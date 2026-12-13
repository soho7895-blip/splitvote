import {test} from 'node:test';
import assert from 'node:assert/strict';
import model from './public/model.js';
import {loadSnapshot, makeServer} from './server.mjs';

const at='2026-12-01T05:33:32Z';
const row={assetId:14,gap:32.5,smart:{direction:'long',longs:15,shorts:3,net:12,eligibleCount:40,netPercent:30},
  crowd:{direction:'short',longs:10,shorts:13,net:-3,eligibleCount:120,netPercent:-2.5}};
const body=(rows=[row])=>({success:true,data:{calculationAt:at,results:rows}});
const n=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test('gap includes non-holders and differs from an active-only fraction',()=>{
  const r=model.snapshot(body()).rows[0];assert.equal(r.gap,32.5);assert.equal(r.exits,3);
  assert.equal(r.weak,'b');assert.equal(model.simulate(r,3).gap,30);
});
test('each count reaches its earliest tie with cohort size fixed',()=>{
  const rows=model.sample().rows;assert.equal(rows.length,6);
  for(const r of rows){
    const saved=structuredClone(r);
    for(let i=0;i<=r.exits;i++){
      const s=model.simulate(r,i);assert.equal(s.opposed,i<r.exits);
      n(s.gap,r.gap-100*i/r[r.weak].eligibleCount);
      assert.equal(s.a.eligibleCount,r.a.eligibleCount);assert.equal(s.b.eligibleCount,r.b.eligibleCount);
      assert.equal(s.remaining,r.exits-i);
    }
    assert.deepEqual(r,saved);
    for(const bad of [-1,0.5,NaN,r.exits+1])assert.throws(()=>model.simulate(r,bad));
  }
});
test('symmetric tie uses first cohort and handles one-sided books',()=>{
  const a={assetId:19,smart:{direction:'short',longs:0,shorts:1,net:-1,eligibleCount:2},
    crowd:{direction:'long',longs:2,shorts:1,net:1,eligibleCount:3}};
  const r=model.snapshot(body([a])).rows[0];assert.equal(r.weak,'a');
  const s=model.simulate(r,1);assert.equal(s.a.shorts,0);assert.equal(s.a.percent,0);
});
test('skip bad denominators, duplicates, stale math and non-opposing groups',()=>{
  const bad=[{smart:{...row.smart,eligibleCount:0}},{smart:{...row.smart,netPercent:60}},
    {crowd:row.smart},{smart:{...row.smart,net:0}},{gap:87},{assetId:0}].map(o=>({...row,...o}));
  const v=model.snapshot(body([...bad,row,row]));assert.equal(v.skipped,7);assert.equal(v.rows.length,1);
  assert.throws(()=>model.snapshot({success:false}));
});
test('server returns only whitelisted aggregates from two documented endpoints',async()=>{
  const calls=[];
  const s=await loadSnapshot('secret-example',async(url,opts)=>{
    calls.push(url);assert.equal(opts.headers['x-api-key'],'secret-example');assert.equal(opts.redirect,'error');
    const d=calls.length===1?body([{...row,source:'private-example',positions:[123]}]):body([{id:14,name:'Solana',symbol:'SOL',logoUrl:'junk'}]);
    return Response.json(d);
  });
  assert.deepEqual(calls,['https://api.centaur.io/v2/signals/smart-money?limit=50','https://api.centaur.io/v2/assets?assetIds=14&limit=50']);
  assert.equal(s.rows[0].symbol,'SOL');assert.doesNotMatch(JSON.stringify(s),/private-example|secret-example|junk/);
});
test('no key, missing permissions, rate limits and bad payloads never switch to sample',async()=>{
  await assert.rejects(loadSnapshot('',()=>assert.fail()),{code:'NO_KEY'});
  for(const [status,code] of [[401,'DENIED'],[403,'DENIED'],[429,'LIMIT'],[502,'UPSTREAM']]){
    await assert.rejects(loadSnapshot('fake',async()=>new Response('',{status})),{code});
  }
  await assert.rejects(loadSnapshot('fake',async()=>Response.json(body([{assetId:5}]))),{code:'FORMAT'});
});
test('directory failure leaves IDs and empty data stays empty',async()=>{
  let calls=0;
  const data=await loadSnapshot('fake',async()=>++calls===1?Response.json(body()):new Response('',{status:401}));
  assert.equal(data.rows[0].symbol,'#14');
  const empty=await loadSnapshot('fake',async()=>Response.json(body([])));
  assert.equal(empty.kind,'live');assert.deepEqual(empty.rows,[]);
});
test('loopback app keeps secrets out of paths, replies, and error details',async t=>{
  const server=makeServer('private-placeholder',async key=>{throw Error(key)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const get=(path,headers={})=>fetch('http://127.0.0.1:'+server.address().port+path,{headers});
  assert.equal((await get('/')).status,200);assert.equal((await get('/.env.local')).status,404);
  assert.equal((await get('/server.mjs')).status,404);
  assert.equal((await get('/api/splits')).status,403);
  const h={'X-Splitvote':'local'};
  assert.equal((await get('/api/splits',{...h,'Sec-Fetch-Site':'cross-site'})).status,403);
  const r=await get('/api/splits',h);
  assert.equal(r.status,502);assert.deepEqual(await r.json(),{error:'UPSTREAM'});
  assert.equal((await get('/api/splits',h)).status,429);
});
