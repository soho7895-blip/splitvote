'use strict';
const $=id=>document.getElementById(id);
const {sample,simulate}=SplitModel;
const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
let ko=false,mode='sample',data=sample(),id=data.rows[0].id,sort='exits',n=0,error='',loading=false,run=0,timer=0;
const tr=(e,k)=>ko?k:e;
const txt=(id,str)=>{$(id).textContent=str};
const press=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
const chosen=()=>data.rows.find(r=>r.id===id);
const fmt=n=>n.toLocaleString('en-US');
const pc=p=>(p>0?'+':'')+p.toFixed(2)+'%';
const diff=v=>v.toFixed(2)+' pp';
const label=g=>g==='a'?tr('Leaders + specialists','상위권 및 전문 참여자'):tr('Other traders','그 외 참여자');
const long=()=>tr('long','롱'), short=()=>tr('short','숏');
const sourceName=()=>mode==='sample'?tr('SAMPLE DATA','가상 예시'):tr('CENTAUR API','Centaur API');
const dateline=()=>mode==='sample'?tr('Fictional counts for testing','테스트용으로 만든 수치'):new Date(data.at).toISOString().slice(0,19).replace('T',' ')+' UTC';
const logos={
  BTC:['#ed8a07','₿'],SOL:['#122d39','≋'],ETH:['#485bb2','♦'],LINK:['#2659cd','⬡'],XRP:['#273940','X'],AVAX:['#c73930','▲']
};
function coin(symbol){
  const v=Object.hasOwn(logos,symbol)?logos[symbol]:null;
  const c=el('span',v?v[1]:symbol[0],'coin');
  if(v){c.style.background=v[0];c.style.color='white'}
  c.setAttribute('aria-hidden','true');
  return c;
}
function staticText(){
  document.documentElement.lang=ko?'ko':'en';
  const labels={
    method:['How it works','계산 방법'],lang:['한국어','English'], sample:['Sample','가상 예시'],live:['Live data','실시간'],
    kicker:['CENTAUR   /   POSITIONING LAB','CENTAUR   /   포지션 분석'],
    headline:['How fragile is the split?','몇 건이면 동수가 될까?'],
    lead:['Two groups hold opposite views. Test how many exits it takes for one side to reach a tie.','두 집단의 순포지션 방향이 반대일 때, 어느 쪽에서 몇 건이 빠지면 동수가 되는지 살펴보세요.'],
    restore:['View sample data','가상 예시 보기'],listTitle:['Assets','종목'],byFragility:['Fewest exits','최소 이탈순'],byGap:['Largest gap','격차순'],
    symbolTitle:['ASSET','종목'],gapTitle:['GAP · PP','격차 · %p'],exitTitle:['EXITS','이탈 수'],
    listNote:['The list shows the original snapshot. Exits count the fewest majority positions that must close for either group to tie.','목록은 원본 기준입니다. 이탈 수는 한 집단에서 롱·숏이 동수가 되는 데 필요한 최소 청산 건수입니다.'],
    exportText:['Save image','이미지 저장'],gapLabel:['NET GAP','순비율 격차'],exitLabel:['EXITS TO TIE','동수까지'],
    testTitle:['Stress test','가상 이탈 실험'],reset:['Reset','초기화'],tie:['Run to tie →','동수까지 실행 →'],
    footnote:['Bars show open counts. Net % includes all eligible traders. No trading or advice.','막대는 보유 건수 비중, 순비율은 전체 대상자 기준입니다. 투자 조언이나 거래 기능은 없습니다.'],
    source:['Centaur methodology ↗','Centaur 공식 산식 ↗'],explainTitle:['Reading the split','분석 방법']
  };
  for(const [key,s] of Object.entries(labels))txt(key,tr(...s));
  $('close').setAttribute('aria-label',tr('Close','닫기'));
  $('explain').replaceChildren();
  const defs=[
    ['Groups','두 집단','Centaur groups the top fifth of qualifying year-to-date leaders with asset specialists. The second group contains the remaining eligible traders. A group label is no guarantee of skill.','Centaur는 연초 이후 평가 기준을 충족한 상위 20%와 해당 종목 전문 참여자를 묶습니다. 나머지 대상자는 두 번째 집단입니다. 분류가 실력을 보장하지는 않습니다.'],
    ['Net gap','순비율 격차','Net % = 100 × (longs − shorts) / eligible traders. The gap is the absolute difference between the two net percentages, in percentage points. Bars use each group’s original long + short count. Gray hatching marks simulated exits.','순비율은 (롱 건수 − 숏 건수) ÷ 전체 대상자 수 × 100입니다. 두 비율 차이의 절댓값을 퍼센트포인트로 표시합니다. 각 막대의 원래 길이는 롱과 숏 건수의 합이고 빗금은 가상 이탈을 나타냅니다.'],
    ['One exit at a time','한 건씩 빼기','Pick the smaller absolute net count, breaking equal counts in favor of the first group. Remove one majority position per step without changing group membership. A tie ends the opposition even if the gap is still wide. This scenario assumes no new entries or flips.','순건수의 절댓값이 작은 집단에서 많은 쪽의 건수를 하나씩 줄입니다. 두 집단의 차이가 같으면 첫 집단을 택합니다. 대상자 수는 고정하고 신규 진입과 방향 전환은 가정하지 않습니다. 한쪽이 동수라면 두 비율의 차이가 남아도 더 이상 반대 방향은 아닙니다.'],
    ['Coverage','데이터 범위','Sample numbers are invented. Live reads up to 50 opposing pairs from the Centaur Smart Money vs Crowd endpoint using the account’s scope. Results are a snapshot. No prices or private data are used to predict a return.','예시 수치는 가상입니다. 실시간은 Centaur API에서 계정에 보이는 반대 방향 종목을 최대 50개까지 조회합니다. 하나의 시점만 비교하며 수익률을 예측하지 않습니다.']
  ];
  for(const [e,k,b,d] of defs)$('explain').append(el('b',tr(e,k)),el('p',tr(b,d)));
}
function paintList(){
  const list=$('assets');
  txt('total',String(data.rows.length).padStart(2,'0'));
  press('byFragility',sort==='exits');press('byGap',sort==='gap');
  const previous=list.scrollTop;
  list.replaceChildren();
  const rows=[...data.rows].sort((x,y)=>sort==='exits'?(x.exits-y.exits||y.gap-x.gap):(y.gap-x.gap||x.exits-y.exits));
  for(const r of rows){
    const btn=el('button',null,'asset');
    btn.dataset.id=r.id;
    btn.setAttribute('aria-pressed',String(r.id===id));
    btn.setAttribute('aria-label',r.name+' '+r.symbol+' · '+diff(r.gap)+' · '+r.exits+tr(' exits','건 이탈'));
    const name=el('b');name.append(coin(r.symbol),el('span',r.symbol));
    btn.append(name,el('span',r.gap.toFixed(2),'num'),el('span',fmt(r.exits),'num'));
    btn.onclick=()=>{
      stop();id=r.id;n=0;
      for(const b of list.children)b.setAttribute('aria-pressed',String(b===btn));
      paintAsset();
    };
    list.append(btn);
  }
  list.scrollTop=previous;
  const active=list.querySelector('[aria-pressed=true]');
  if(active){
    const a=active.getBoundingClientRect(),b=list.getBoundingClientRect();
    if(a.left<b.left||a.right>b.right)list.scrollLeft+=a.left-b.left-12;
    if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top;
  }
}
function paintAsset(){
  const r=chosen();
  $('icon').replaceChildren(coin(r.symbol));
  txt('assetName',r.name);
  txt('ticker',r.symbol+'   /   '+sourceName());
  $('loss').max=r.exits;
  $('chart').replaceChildren();
  for(const key of ['a','b']){
    const group=el('section',null,'group');
    const head=el('div',null,'group-top');
    const value=el('b');value.id=key+'net';
    head.append(el('h3',label(key)),value);
    const marks=el('div',null,'marks');marks.setAttribute('aria-hidden','true');
    const total=r[key].longs+r[key].shorts;
    if(total<=72)marks.style.setProperty('--unit',100/total+'%');
    for(const part of ['long','removed','short']){const mark=el('i',null,part);mark.id=key+part;marks.append(mark)}
    const sub=el('div',null,'group-sub');
    const legend=el('div',null,'legend');legend.id=key+'count';
    sub.append(legend,el('span',fmt(r[key].eligibleCount)+tr(' eligible','명 기준')));
    group.append(head,marks,sub);$('chart').append(group);
  }
  paintTest();
}
function paintTest(){
  const r=chosen(),s=simulate(r,n),g=r[r.weak],side=g.net>0?long():short();
  $('gap').replaceChildren(el('b',s.gap.toFixed(2)),el('span',ko?' %p':' pp'));
  txt('exits',fmt(s.remaining));
  txt('outcome',s.opposed?tr('OPPOSING','반대 방향'):tr('TIE REACHED','동수 도달'));
  $('outcome').classList.toggle('tied',!s.opposed);
  for(const k of ['a','b']){
    const v=s[k],total=r[k].longs+r[k].shorts;
    $(k+'net').className='net '+(v.net>0?'pos':v.net<0?'neg':'');
    txt(k+'net',tr('Net ','순비율 ')+pc(v.percent));
    for(const [part,amt] of [['long',v.longs],['short',v.shorts],['removed',total-v.longs-v.shorts]])
      $(k+part).style.width=(100*amt/total)+'%';
    $(k+'count').replaceChildren(el('span',fmt(v.longs)+' '+long()),el('span',fmt(v.shorts)+' '+short()));
  }
  txt('hint',tr('Remove '+side+' positions from ', '이탈 대상은 ')+label(r.weak)+tr('. Keep both groups the same size.','의 '+side+'입니다. 전체 인원은 고정합니다.'));
  $('loss').value=n;
  txt('step',fmt(n)+' / '+fmt(r.exits));
  $('reset').disabled=n===0&&!timer;
  $('tie').disabled=n===r.exits||!!timer;
  txt('verdict',s.opposed?
    tr('Still split. '+s.remaining+(s.remaining===1?' more exit':' more exits')+' would bring one group to a tie.',
      '두 집단의 방향이 반대입니다. '+s.remaining+'건 더 빠지면 한쪽이 동수가 됩니다.'):
    tr('Split gone. One group is neutral, even with a '+diff(s.gap)+' gap.',
      '대립이 사라졌습니다. 한쪽이 동수여도 격차는 '+s.gap.toFixed(2)+'%p입니다.'));
}
function paint(){
  staticText();
  press('live',mode==='live');press('sample',mode==='sample');
  $('live').disabled=loading;
  const src=el('span',sourceName(),'tag'+(mode==='live'?' online':''));
  const right=el('div',null,'right');
  if(loading)right.append(el('span',tr('Fetching counts…','조회 중…')));
  else if(!error){
    right.append(el('span',dateline()));
    if(data.skipped)right.append(el('span',data.skipped+tr(' skipped','건 제외')));
  }
  if(mode==='live'&&!loading){
    const again=el('button',tr('Refresh','새로고침'));again.onclick=live;right.append(again);
  }
  $('status').replaceChildren(src,right);
  $('work').hidden=!!error||loading||!data?.rows.length;
  $('issue').hidden=loading||!$('work').hidden;
  if(error||!data?.rows.length){
    const copy={
      NO_KEY:['Live mode requires a Centaur API key on the local server. The sample remains available separately.','실시간 조회에 필요한 Centaur API 키가 로컬 서버에 없습니다. 예시는 별도로 볼 수 있습니다.'],
      OFFLINE:['This standalone preview runs offline. Start the local server with your Centaur API key to use Live data.','독립 실행 파일은 오프라인 데모입니다. 실시간 조회는 Centaur API 키가 설정된 로컬 서버에서 가능합니다.'],
      LIMIT:['Request limit reached. Wait a moment, then refresh.','호출 한도에 도달했습니다. 잠시 후 새로고침하세요.'],
      DENIED:['Centaur denied access. Check email verification and the stats.read permission.','Centaur 접근이 거절됐습니다. 이메일 인증과 stats.read 권한을 확인하세요.'],
      EMPTY:['No opposing positions in this snapshot.','현재 조회 결과에는 방향이 반대인 종목이 없습니다.'],
      FORMAT:['No valid counts. Centaur’s response could not be verified.','응답에서 확인 가능한 정상 수치를 찾지 못했습니다.'],
      UPSTREAM:['Cannot reach Centaur. Refresh to try again.','Centaur 응답을 가져오지 못했습니다. 다시 시도하세요.']
    };
    txt('issueText',tr(...(copy[error||'EMPTY']||copy.UPSTREAM)));
  }
  if(!$('work').hidden){paintList();paintAsset()}
}
function stop(){clearInterval(timer);timer=0}
async function live(){
  stop();
  const request=++run;
  mode='live';n=0;loading=true;data=null;error='';paint();
  try{
    if(location.protocol==='file:'){error='OFFLINE';return}
    const res=await fetch('/api/splits',{headers:{'X-Splitvote':'local'},cache:'no-store',signal:AbortSignal.timeout(27000)});
    const value=await res.json();
    if(request!==run)return;
    if(!res.ok){error=value.error||'UPSTREAM';return}
    if(value.kind!=='live'||!Array.isArray(value.rows)||!Number.isFinite(Date.parse(value.at)))throw Error();
    data=value;id=data.rows[0]?.id;
  }catch{if(request===run)error='UPSTREAM'}
  finally{if(request===run){loading=false;paint()}}
}
function resetSample(){stop();run++;mode='sample';data=sample();id=data.rows[0].id;n=0;error='';loading=false;paint()}
$('sample').onclick=$('restore').onclick=resetSample;
$('live').onclick=live;
$('method').onclick=()=>$('info').showModal();
$('close').onclick=()=>$('info').close();
$('lang').onclick=()=>{stop();ko=!ko;paint()};
$('loss').oninput=e=>{stop();n=Number(e.target.value);paintTest()};
$('reset').onclick=()=>{stop();n=0;paintTest()};
$('tie').onclick=()=>{
  stop();
  const end=chosen().exits;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){n=end;paintTest();return}
  const step=Math.ceil((end-n)/10);
  timer=setInterval(()=>{n=Math.min(end,n+step);if(n===end)stop();paintTest()},Math.max(100,Math.round(1050/Math.min(end-n,10))));
  paintTest();
};
$('byGap').onclick=()=>{sort='gap';paintList()};
$('byFragility').onclick=()=>{sort='exits';paintList()};
$('export').onclick=()=>{
  const r=chosen(),s=simulate(r,n),c=el('canvas');c.width=1200;c.height=720;
  const ctx=c.getContext('2d'),ink='#102832';
  const block=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  const write=(value,x,y,size,bold=false,color=ink,max=1070)=>{
    ctx.fillStyle=color;ctx.font=(bold?'700 ':'400 ')+size+'px "Segoe UI", "Malgun Gothic", sans-serif';ctx.fillText(value,x,y,max);
  };
  block('#f6f7f3',0,0,1200,720);
  write('Splitvote   /   '+sourceName()+'   /   '+dateline(),58,60,24,true);
  block(ink,58,85,1084,2);
  write(r.symbol+'   '+r.name,58,159,53,true,ink,660);
  write(diff(s.gap)+tr(' gap',' 격차'),830,159,38,true,ink,302);
  write(n?tr('Simulation · ','시뮬레이션 · ')+$('hint').textContent:tr('Baseline · No simulated exits','원본 · 가상 이탈 없음'),58,217,24);
  for(const [i,key] of ['a','b'].entries()){
    const v=s[key],y=294+i*130,total=r[key].longs+r[key].shorts;
    write(label(key)+'   '+pc(v.percent),58,y,29,true);
    write(v.longs+' '+long()+' / '+v.shorts+' '+short()+' · '+v.eligibleCount+tr(' eligible','명'),641,y,23,false,ink,498);
    block('#cdd3d6',58,y+20,1084,43);
    block('#2158dd',58,y+20,1084*v.longs/total,43);
    block('#ef592a',1142-1084*v.shorts/total,y+20,1084*v.shorts/total,43);
  }
  block(ink,0,533,1200,187);
  write(n+tr(' simulated exits · ','건 가상 이탈 · ')+$('outcome').textContent,58,592,32,true,'white');
  write($('verdict').textContent,58,639,25,false,'white');
  write(tr('Net uses eligible traders. Bars use initial counts. Research only.','순비율은 전체 대상자, 막대는 원래 보유 건수를 기준으로 합니다.'),58,684,21,false,'#cbdde4');
  const link=el('a');link.download='Splitvote-'+mode+'-'+r.id+'-'+n+'.png';link.href=c.toDataURL('image/png');link.click();
};
paint();
