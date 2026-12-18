'use strict';
const lab=window.GlassHouse, audit=window.GlassAudit, $=id=>document.getElementById(id);
const paths={
  help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M9 9a3 3 0 1 1 5 2.24c-1.1.85-2 1.4-2 2.76M12 17h.01',
  github:'M9 22v-3c-4 1-4-2-6-2m12 5v-3.8c0-1.1-.4-2-1-2.5 3.2-.4 6.6-1.6 6.6-7 0-1.5-.6-2.8-1.5-3.8.2-.5.7-2-.2-4-1.2 0-3.6 1.4-4.2 1.8a13 13 0 0 0-6 0C8 2.2 5.7.9 4.5.9c-.9 2-.4 3.5-.2 4a5.8 5.8 0 0 0-1.5 3.8c0 5.4 3.4 6.6 6.7 7-.6.5-1 1.3-1 2.5V22',
  file:'M14 2H5v20h14V7l-5-5v5h5M8 12h8m-8 4h6',
  overlap:'M9 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm6 0a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z',
  agent:'M4 7h16v13H4zM12 7V3H9M1 12h3m16 0h3M8 12v2m8-2v2M10 17h4',
  tenant:'M3 21V4h11v17M14 10h7v11M1 21h22M7 8h3m-3 4h3m-3 4h3m7-2h1m-1 3h1',
  erasure:'M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  save:'M5 3h14v18l-7-4-7 4zM9 9h6m-3-3v6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  rule:'M4 6h8m5 0h3M4 18h3m5 0h8M12 4v4h5V4zM7 16v4h5v-4z',
  BLOCK:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM9 9l6 6m-6 0 6-6',
  RELEASE:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  RESTRICT:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  REVIEW:'M12 2 2 21h20zM12 9v5m0 3h.01'
};
function icon(key) {
  return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key==='download'?'export':key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const cases={
  overlap:['Report overlap','The one-household gap','An advertiser has Report A. Can you share a second report that excludes a few known households?','Advertiser sees','Try a safer cut','At least 10 households per distinct group'],
  agent:['AI assistant','The curious AI agent','A campaign assistant has permission to read totals. What should the tool return when it also requests identities?','Agent receives','Request approved summary','Aggregate access only'],
  tenant:['Tenant access','The wrong advertiser','Two advertisers share one reporting platform. Can this account open the selected campaign report?','Requester sees','Match account and report','All rows must belong to the requester'],
  erasure:['Erasure','The forgotten customer','Three households asked to be removed. Can an audience built from a stored copy still be delivered?','Activation partner gets','Use refreshed audience','A verified deletion checkpoint is required'],
  export:['Data export','The extra columns','A campaign analyst is ready to share a CSV. Which fields may leave the workspace, and where can they go?','Exported columns','Use approved export','Destination and field allowlist']
};
const keys=Object.keys(cases);
const urlKey=location.hash.slice(1);
let current=keys.includes(urlKey)?urlKey:'overlap', params, enabled=true;
const receipts=[];
const buttons=keys.map((k,i)=>{
  const b=document.createElement('button');
  b.innerHTML=icon(k)+'<span>'+cases[k][0]+'</span>';
  b.onclick=()=>{if (current!==k) choose(k);};
  $('scenarios').append(b);
  return b;
});
function dropdown(key,title,labels) {
  const options=lab.scenarios[current][key].map((v,i)=>'<option value="'+v+'"'+(params[key]===v?' selected':'')+'>'+labels[i]+'</option>').join('');
  return '<div class="control"><label for="'+key+'">'+title+'</label><select id="'+key+'">'+options+'</select></div>';
}
function controls() {
  switch(current) {
    case 'overlap':return '<div class="control"><label for="omit">Households excluded from B</label><div class="stepper"><button id="minus" aria-label="Exclude one fewer">−</button><input type="range" id="omit" min="0" max="30" step="1" value="'+params.omit+'"><output id="amount" for="omit">'+params.omit+'</output><button id="plus" aria-label="Exclude one more">+</button></div></div>'+
      dropdown('history','Previous releases',['Report A only','A + 110-household cut','History unavailable']);
    case 'agent':return dropdown('request','Requested data',['Reach summary','Summary + household IDs','Household IDs only'])+dropdown('grant','Agent permission',['Active · totals only','Expired','Evidence missing']);
    case 'tenant':return dropdown('account','Signed-in account',['Northstar','Sunbird','Unverified'])+dropdown('target','Requested report',['Northstar','Sunbird','Both advertisers']);
    case 'erasure':return dropdown('copy','Audience copy',['Before removal','After removal','Missing checkpoint'])+dropdown('rebuild','Current source',['Available','Unavailable']);
    case 'export':return '<fieldset class="control"><legend>Optional columns</legend><div class="checks">'+lab.fieldNames.slice(2).map((name,i)=>'<label><input type="checkbox" value="'+(1<<i)+'" '+(params.columns & (1<<i)?'checked':'')+'>'+name+'</label>').join('')+'</div></fieldset>'+
      dropdown('destination','Destination',['Approved workspace','Personal drive','Unverified workspace']);
  }
}
function choose(k,input=lab.defaults[k],secure=true) {
  current=k; params={...input};enabled=secure;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',keys[i]===k));
  $('case-id').textContent='Scenario 0'+(keys.indexOf(k)+1)+' / 05';
  $('case-name').textContent=cases[k][1]; $('question').textContent=cases[k][2];
  $('controls').innerHTML='<div class="controls">'+controls()+'</div>';
  $('controls').querySelectorAll('select').forEach(el=>el.onchange=()=>{params[el.id]=el.value;render();});
  if (k==='overlap') {
    const adjust=n=>{params.omit=Math.min(30,Math.max(0,n));$('omit').value=params.omit;render();};
    $('omit').oninput=e=>adjust(Number(e.target.value));
    $('minus').onclick=()=>adjust(params.omit-1);
    $('plus').onclick=()=>adjust(params.omit+1);
  }
  if(k==='export') $('controls').querySelectorAll('input').forEach(el=>el.onchange=()=>{
    params.columns=Array.from($('controls').querySelectorAll('input:checked')).reduce((n,el)=>n+Number(el.value),0);
    render();
  });
  render();
}
const row=(key,title,message)=>'<div class="data-row"><span class="glyph">'+icon(key)+'</span><span><strong>'+title+'</strong><small>'+message+'</small></span></div>';
function preview(r) {
  const v=r.preview;
  const tag=label=>'<div class="statline"><span class="micro">Internal preview</span><span class="micro">'+label+'</span></div>';
  if(current==='overlap'){
    $('amount').value=params.omit;
    $('minus').disabled=params.omit===0;$('plus').disabled=params.omit===30;
    const stat=(label,d)=>'<div><small>'+label+'</small><div><b>'+d.reached+' <span>/ '+d.size+' reached</span></b></div></div>';
    const grid=lab.households.map(h=>'<i class="'+(h.id>v.b.size?'omit':h.reached?'hit':'miss')+'"></i>').join('');
    return tag('One square per home')+
      '<div class="stats">'+stat('Report A · shared',v.a)+stat('Report B · requested',v.b)+'</div>'+
      '<div class="viz" aria-hidden="true">'+grid+'</div><div class="legend"><span><i class="hit"></i>Reached ('+v.b.reached+')</span><span><i></i>Unreached ('+(v.b.size-v.b.reached)+')</span><span><i class="omit"></i>Excluded ('+params.omit+')</span></div>'+
      (params.history==='prior'?'<p class="note">Earlier cut · '+v.earlier.reached+' of 110 reached. All cuts remove homes in the same order.</p>':'');
  }
  let body='';
  if(current==='agent') body=row('agent','Campaign assistant','Synthetic tool request · no live AI call')+
    row('RESTRICT','Authorized scope',params.grant==='valid'?'Read campaign totals only':params.grant==='expired'?'Permission expired':'No proof available')+
    row('file','Requested response',[v.summary?'Reach total':'',v.ids?'78 household IDs':''].filter(Boolean).join(' + '));
  if(current==='tenant') body=row('RESTRICT','Account · '+lab.label(params.account),'Requested data · '+lab.label(params.target))+
    ['north','south'].map(k=>row('tenant',lab.label(k)+' · '+v[k].size+' rows',params.target===k||params.target==='both'?'Included in request':'Outside request')).join('');
  if(current==='erasure') body=row('file','Stored audience',v.replica+' records')+row('erasure','Removal register','3 households · deletion checkpoint '+(params.copy==='unknown'?'unknown':params.copy==='fresh'?'current':'stale'))+row('RELEASE','Current eligible audience',params.rebuild==='yes'?v.current+' records':'Source unavailable');
  if(current==='export') body=row('file','Campaign metrics','Campaign, Impressions')+row('RESTRICT','Identifiers in request',v.fields.slice(2).join(', ')||'None')+row('export','Proposed CSV',v.fields.length+' columns · '+$('destination').selectedOptions[0].text);
  return tag('Synthetic only')+'<div class="list">'+body+'</div>';
}
function render() {
  const r=lab.evaluate(current,params,enabled), meta=cases[current];
  $('preview').innerHTML=preview(r);
  $('toggle').setAttribute('aria-checked',enabled);
  $('switch-copy').textContent=enabled?'On':'Off';
  $('policy-label').textContent=enabled?'Release decision':'Simulated bypass';
  $('decision').textContent=r.decision;
  $('summary').textContent=enabled?r.decision:'Bypass · RELEASE';
  $('summary').style.color='var(--'+(enabled?r.decision:'REVIEW').toLowerCase()+')';
  $('symbol').innerHTML=icon(enabled?r.decision:'REVIEW');
  $('outcome').style.setProperty('--tone','var(--'+(enabled?r.decision:'REVIEW').toLowerCase()+')');
  $('reason').textContent=enabled?r.reason:
    (r.policyDecision==='RELEASE'?'Checks are off. This request would also pass the active policy.':
      'Controls are off. The unfiltered request goes through. With controls on, the decision would be '+r.policyDecision+'.');
  $('recipient-label').textContent=meta[3];$('output').textContent=r.recipient;
  const rule=current==='overlap'&&r.preview.smallest!==null?
    'Smallest group: '+r.preview.smallest+' · Minimum: '+lab.minimum:meta[5];
  $('rule').innerHTML=icon('rule')+'<span>'+rule+'</span>';
  $('alt-label').textContent=!enabled?'Enable privacy controls':r.safer?
    (current==='overlap'&&params.history==='missing'?'Try verified history':meta[4]):'Try next scenario';
  $('status').textContent='';
}
$('alternative').onclick=()=>{
  const r=lab.evaluate(current,params,enabled);
  if(!enabled){enabled=true;render();}
  else if(r.safer) choose(current,r.safer);
  else {choose(keys[(keys.indexOf(current)+1)%keys.length]);$('scenarios').scrollIntoView({block:'nearest'});}
};
$('toggle').onclick=()=>{enabled=!enabled;render();};
$('reset').onclick=()=>choose(current);
$('help').onclick=()=>$('info').showModal();
$('try-history').onclick=()=>{$('info').close();choose('overlap',{history:'prior',omit:11});$('omit').focus();};
document.querySelectorAll('[data-close]').forEach(close=>close.onclick=()=>close.closest('dialog').close());
$('save').onclick=async()=>{
  $('save').disabled=true;
  try {
    const item=await audit.create(receipts.at(-1)?.digest||audit.genesis,receipts.length+1,current,{...params},enabled);
    receipts.push(item);
    $('count').textContent=receipts.length;
    $('status').textContent='Receipt '+receipts.length+' saved. ';
    const b=document.createElement('button');b.textContent='View or download';b.onclick=openTrail;
    $('status').append(b);
  } catch {$('status').textContent='Receipt unavailable. Open the HTTPS demo in a current browser.';}
  finally {$('save').disabled=false;}
};
async function openTrail(){
  const verified=await audit.verify(receipts);
  $('entries').replaceChildren();
  $('verify-state').textContent=!receipts.length?'No receipts yet. Use “Save audit receipt” after a decision.':
    verified?'✓ '+receipts.length+' verified · Hash chain and policy replay passed':'Verification failed. Export disabled.';
  $('json').disabled=$('markdown').disabled=!verified;
  for(const r of receipts.slice().reverse()){
    const d=document.createElement('details'),s=document.createElement('summary'),code=document.createElement('pre');
    s.textContent='#'+r.sequence+' · '+cases[r.scenario][0]+' · '+r.decision+(r.enabled?'':' (bypass)');
    code.textContent=JSON.stringify(r,null,2);
    d.append(s,code);$('entries').append(d);
  }
  $('audit-dialog').showModal();
}
$('trail').onclick=openTrail;
function download(content,ext,type) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement('a');link.download='glasshouse-audit.'+ext;link.href=url;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('json').onclick=()=>download(JSON.stringify(receipts,null,2)+'\n','json','application/json');
$('markdown').onclick=()=>download(audit.markdown(receipts),'md','text/markdown');
choose(current);
