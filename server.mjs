import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import model from './public/model.js';

const upstream = 'https://api.centaur.io/v2/';
const files = new Map([['/','index.html'],['/style.css','style.css'],['/model.js','model.js'],['/ui.js','ui.js']]);
const mime = {css:'text/css',js:'text/javascript',html:'text/html'};
const fail = code => Object.assign(new Error(code), {code});

export async function loadSnapshot(key, request=fetch) {
  if(!key?.trim())throw fail('NO_KEY');
  async function read(path) {
    const r=await request(upstream+path,{headers:{'x-api-key':key,accept:'application/json'},
      redirect:'error',signal:AbortSignal.timeout(12000)});
    if([401,403].includes(r.status))throw fail('DENIED');
    if(r.status===429)throw fail('LIMIT');
    if(!r.ok)throw fail('UPSTREAM');
    const json=await r.json();
    if(json?.success!==true || !Array.isArray(json?.data?.results))throw fail('FORMAT');
    return json;
  }
  const raw=await read('signals/smart-money?limit=50');
  let cleaned;
  try{cleaned=model.snapshot(raw)}catch{throw fail('FORMAT')}
  if(!cleaned.rows.length){
    if(cleaned.skipped)throw fail('FORMAT');
    return cleaned;
  }
  const ids=cleaned.rows.map(row=>row.id).join(',');
  let labels;
  try{labels=(await read('assets?assetIds='+ids+'&limit=50')).data.results}
  catch{return cleaned} // An asset ID is a truthful fallback if directory access fails.
  return model.snapshot(raw,labels);
}

export function makeServer(key=process.env.CENTAUR_API_KEY,read=loadSnapshot) {
  let pending, next=0;
  return createServer(async(req,res)=>{
    const send=(status,content,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:"});
      res.end(content);
    };
    const json=(status,obj)=>send(status,JSON.stringify(obj));
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'') || req.headers['sec-fetch-site']==='cross-site')return json(403,{error:'FORBIDDEN'});
    if(req.method!=='GET')return json(405,{error:'GET_ONLY'});
    if(req.url==='/api/splits'){
      if(req.headers['x-splitvote']!=='local')return json(403,{error:'FORBIDDEN'});
      if(!pending && Date.now()<next)return json(429,{error:'LIMIT'});
      try{
        if(!pending){
          next=Date.now()+5000;
          pending=Promise.resolve().then(()=>read(key)).finally(()=>{pending=null});
        }
        return json(200,await pending);
      }catch(e){
        const status=({NO_KEY:503,DENIED:403,LIMIT:429,FORMAT:502})[e?.code];
        return json(status||502,{error:status?e.code:'UPSTREAM'});
      }
    }
    if(!files.has(req.url))return json(404,{error:'NOT_FOUND'});
    const file=files.get(req.url);
    try{send(200,await readFile(new URL('public/'+file,import.meta.url)),mime[file.split('.').pop()])}
    catch{json(500,{error:'FILE'})}
  });
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const s=makeServer();
  s.listen(Number(process.env.PORT||43187),'127.0.0.1',()=>console.log('Splitvote • http://127.0.0.1:'+s.address().port+'/'));
}
