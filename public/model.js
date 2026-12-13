/* Counts are observations in a snapshot, not dollars, orders or price forecasts. */
'use strict';
(function(scope){
  function counts(longs, shorts, eligibleCount) {
    if (![longs,shorts,eligibleCount].every(Number.isSafeInteger) ||
        Math.min(longs,shorts)<0 || eligibleCount<1 ||
        Math.max(longs,shorts)>eligibleCount || !Number.isSafeInteger(longs+shorts)) {
      throw Error('Invalid group counts');
    }
    const net=longs-shorts;
    return {longs,shorts,eligibleCount,net,percent:100*net/eligibleCount};
  }

  function group(data) {
    const g=counts(data.longs,data.shorts,data.eligibleCount);
    if (!g.net || data.direction!==(g.net>0?'long':'short') ||
        !Number.isSafeInteger(data.net) || Math.abs(g.net)!==Math.abs(data.net)) throw Error('Invalid net');
    if(data.netPercent!=null && (!Number.isFinite(data.netPercent) ||
       Math.abs(Math.abs(data.netPercent)-Math.abs(g.percent))>0.011)) throw Error('Invalid denominator');
    return g;
  }
  function snapshot(payload, labels=[], kind='live') {
    if (payload?.success!==true || !Array.isArray(payload.data?.results) ||
        payload.data.results.length>50 || typeof payload.data.calculationAt!=='string' ||
        !Number.isFinite(Date.parse(payload.data.calculationAt))) throw Error('Incomplete snapshot');
    const names=new Map(labels.filter(a=>typeof a?.name==='string'&&typeof a.symbol==='string').map(a=>[a.id,a]));
    const seen=new Set(), rows=[];
    for(const r of payload.data.results){
      if(!Number.isSafeInteger(r?.assetId)||r.assetId<1||seen.has(r.assetId))continue;
      let a,b;
      try{a=group(r.smart);b=group(r.crowd)}catch{continue}
      if(Math.sign(a.net)===Math.sign(b.net))continue;
      const name=names.get(r.assetId);
      const gap=Math.abs(a.percent-b.percent);
      if(r.gap!=null && (!Number.isFinite(r.gap)||Math.abs(Math.abs(r.gap)-gap)>0.021))continue;
      seen.add(r.assetId);
      rows.push({id:r.assetId,name:name?.name.slice(0,54)||'Asset #'+r.assetId,
        symbol:name?.symbol.slice(0,16)||'#'+r.assetId,
        a,b,gap,exits:Math.min(Math.abs(a.net),Math.abs(b.net)),
        weak:Math.abs(a.net)<=Math.abs(b.net)?'a':'b'});
    }
    return {kind,at:payload.data.calculationAt,rows,skipped:payload.data.results.length-rows.length};
  }

  function simulate(row, n) {
    if(!Number.isSafeInteger(n)||n<0||n>row.exits)throw Error('Outside the tie boundary');
    const g=row[row.weak];
    const adjusted=counts(g.longs-(g.net>0?n:0),g.shorts-(g.net<0?n:0),g.eligibleCount);
    const a=row.weak==='a'?adjusted:row.a, b=row.weak==='b'?adjusted:row.b;
    return {a,b,remaining:row.exits-n,gap:Math.abs(a.percent-b.percent),opposed:a.net*b.net<0};
  }

  function sample(){
    // Deliberately fictional, manually chosen cases. No real identifiers or API data.
    const group=(l,s,e)=>({longs:l,shorts:s,eligibleCount:e,net:l-s,direction:l>s?'long':'short'});
    const entries=[
      ['SOL','Solana', [15,3,40],[10,13,120]],
      ['BTC','Bitcoin',[9,17,44],[46,17,220]],
      ['ETH','Ethereum',[23,5,60],[15,49,310]],
      ['LINK','Chainlink',[8,4,38],[5,25,140]],
      ['AVAX','Avalanche',[4,15,42],[24,11,132]],
      ['XRP','XRP',[9,3,70],[12,22,200]]
    ];
    const names=entries.map(([symbol,name],i)=>({id:i+1,symbol,name}));
    const results=entries.map(([, ,a,b],i)=>({assetId:i+1,smart:group(...a),crowd:group(...b)}));
    const result=snapshot({success:true,data:{calculationAt:'2000-01-01T00:00:00Z',results}},names,'sample');
    result.at=null;
    return result;
  }
  const api=Object.freeze({snapshot,simulate,sample});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else scope.SplitModel=api;
})(globalThis);
