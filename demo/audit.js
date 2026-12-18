(function (root, factory) {
  'use strict';
  if (typeof module==='object' && module.exports)
    module.exports=factory(require('./engine.js'),require('node:crypto').webcrypto);
  else root.GlassAudit=factory(root.GlassHouse,root.crypto);
})(globalThis, function (lab,crypto) {
  'use strict';
  const genesis='0'.repeat(64);
  function canonical(value) {
    if (Array.isArray(value)) return '['+value.map(canonical).join(',')+']';
    if (value && typeof value==='object') return '{'+Object.keys(value).sort()
      .map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  async function hash(value) {
    const bytes=new TextEncoder().encode(canonical(value));
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function create(previous,sequence,scenario,params,enabled,time=new Date().toISOString()) {
    if (new Date(time).toISOString()!==time) throw new Error('Expected UTC date');
    const result=lab.evaluate(scenario,params,enabled);
    const row={sequence,previous,scenario,params:{...params},enabled,time,version:lab.version,
      decision:result.decision,policy:result.policyDecision,rule:result.rule,snapshot:await hash(lab.households)};
    return {...row,digest:await hash(row)};
  }
  async function verify(rows) {
    let prev=genesis;
    try {
      if (!Array.isArray(rows) || !rows.length) return false;
      for (const [i,r] of rows.entries()) {
        const expected=await create(prev,i+1,r.scenario,r.params,r.enabled,r.time);
        if (canonical(r)!==canonical(expected)) return false;
        prev=r.digest;
      }
      return true;
    } catch {return false;}
  }
  function markdown(rows) {
    const lines=['# GlassHouse | Synthetic disclosure decisions','',
      'Internal simulation. No customer data. Each receipt captures a separate experiment.',
      'Controls off means a simulated bypass. No reports were actually sent.','',
      'Final digest `'+rows.at(-1).digest+'`',''];
    for (const r of rows) {
      const result=lab.evaluate(r.scenario,r.params,r.enabled);
      lines.push('## '+r.sequence+' · '+r.scenario+' · '+r.decision,'',
        r.time+' · '+r.version+' · Controls '+(r.enabled?'on':'off'),'',
        'Policy result **'+r.policy+'** · `'+r.rule+'`','',result.reason,'',
        'Recipient view: '+result.recipient,'','Settings `'+canonical(r.params)+'`','',
        'Snapshot `'+r.snapshot+'`','',
        'Previous `'+r.previous+'`','',
        'Digest `'+r.digest+'`','');
    }
    return lines.join('\n');
  }
  return {canonical,hash,create,verify,genesis,markdown};
});
