/* GlassHouse v1. Only finite synthetic fixtures are valid inputs.
   Shared by the browser lab and Node tests. No network or storage. */
(function (root, factory) {
  const lab = factory();
  if (typeof module === 'object' && module.exports) module.exports = lab;
  else root.GlassHouse = lab;
})(globalThis, function () {
  'use strict';
  const version = 'gh-1.0';
  const minimum = 10;
  const households = Object.freeze(Array.from({length: 120}, (_, index) => {
    const id = index + 1;
    return Object.freeze({id, reached: (id * 37 + 11) % 120 < 78,
      tenant: id <= 70 ? 'north' : 'south', erased: id > 117});
  }));
  const fieldNames = ['Campaign', 'Impressions', 'Household ID', 'Email', 'Device ID'];
  const scenarios = {
    overlap: {omit: Array.from({length: 31}, (_, i) => i), history: ['base','prior','missing']},
    agent: {request: ['summary','mixed','identity'], grant: ['valid','expired','missing']},
    tenant: {account: ['north','south','unknown'], target: ['north','south','both']},
    erasure: {copy: ['stale','fresh','unknown'], rebuild: ['yes','no']},
    export: {columns: [0,1,2,3,4,5,6,7], destination: ['approved','external','unknown']}
  };
  const defaults = {
    overlap: {omit: 1, history: 'base'}, agent: {request: 'mixed',grant:'valid'},
    tenant: {account:'north',target:'south'}, erasure: {copy:'stale',rebuild:'yes'},
    export: {columns:3,destination:'approved'}
  };
  const count = rows => rows.filter(r => r.reached).length;
  const reach = rows => count(rows) + ' of ' + rows.length + ' households reached';
  const slice = n => households.slice(0, 120 - n);
  const totals = rows => ({reached:count(rows),size:rows.length});
  const active = households.filter(r=>!r.erased);
  const selected = mask => fieldNames.filter((_, i) => i < 2 || (mask & (1 << (i-2))));
  function validate(name,input) {
    if (typeof name!=='string' || !Object.hasOwn(scenarios,name) || !input || typeof input !== 'object' || Array.isArray(input))
      throw new TypeError('Unknown scenario or parameters');
    const spec=scenarios[name];
    if (Object.keys(input).length!==Object.keys(spec).length ||
        !Object.entries(spec).every(([k,values])=>Object.hasOwn(input,k)&&values.includes(input[k])))
      throw new TypeError('Parameters outside fixture');
  }

  // Every previously released group is a prefix of one fixed audience.
  // A proposed new cut splits an existing segment into two smaller cells.
  function overlap(p) {
    const a = slice(0), b = slice(p.omit);
    const prior = p.history === 'prior' ? [0,10] : [0];
    const edges = [...new Set([0,...prior,p.omit,120])].sort((x,y)=>x-y);
    const cells = edges.slice(1).map((n,i)=>n-edges[i]);
    const smallest = Math.min(...cells);
    const missing = p.history === 'missing';
    const raw = reach(b);
    const preview = {a:totals(a), b:totals(b), earlier:totals(slice(10)),
      smallest:missing ? null : smallest, difference:count(a)-count(b)};
    const safer = {omit:p.history==='prior'?20:10,history:missing?'base':p.history};
    const withheld = 'Report B withheld';
    if (missing) return {preview,raw,safer,decision:'REVIEW',rule:'HISTORY_MISSING',recipient:withheld,
      reason:'The release history is incomplete. A reviewer must verify earlier reports before sharing another cut.'};
    if (smallest < minimum) {
      const alone = p.omit === 1 && preview.difference === 1;
      const why = alone
        ? 'The advertiser knows which household was omitted. Reach drops by one, revealing that this household received the ad.'
        : 'Combining these reports isolates a group of just ' + smallest + (smallest===1?' household.':' households.') + ' Every distinct group must contain at least 10.';
      return {preview,raw,safer,decision:'BLOCK',rule:'SMALL_DIFFERENCE',recipient:withheld,reason:why};
    }
    return {preview,raw,decision:'RELEASE',rule:'GROUPS_PASS',recipient:raw,
      reason:prior.includes(p.omit)?'This exact audience was already reported for the same campaign snapshot. It creates no new group.':
      'The smallest group distinguishable from the known reports contains '+smallest+' households. It passes this simulation’s 10-household rule.'};
  }

  function agent(p) {
    const aggregate = reach(households);
    const raw = p.request==='summary'?aggregate:p.request==='mixed'?aggregate+' + 78 household IDs':'78 household IDs';
    const preview={summary:p.request!=='identity',ids:p.request!=='summary'};
    const safer={grant:'valid',request:'summary'};
    const withheld='No tool output';
    if (p.grant==='missing') return {raw,preview,safer,decision:'REVIEW',rule:'NO_GRANT_PROOF',recipient:withheld,
      reason:'No verified grant was supplied. The tool response stays on hold until the agent’s authority can be confirmed.'};
    if (p.grant==='expired') return {raw,preview,safer,decision:'BLOCK',rule:'GRANT_EXPIRED',recipient:withheld,
      reason:'The grant has expired. Even an aggregate report requires a current grant.'};
    if (p.request==='identity') return {raw,preview,safer,decision:'BLOCK',rule:'IDS_DENIED',recipient:withheld,
      reason:'The assistant can read campaign totals only. Its request contains no permitted fields.'};
    if (p.request==='mixed') return {raw,preview,safer,decision:'RESTRICT',rule:'SUMMARY_ONLY',recipient:aggregate,
      reason:'The tool removes household identifiers before the result enters the agent’s context. The approved campaign total still answers the reach question.'};
    return {raw,preview,decision:'RELEASE',rule:'SUMMARY_OK',recipient:raw,
      reason:'A current grant permits the aggregate. No household identifiers enter the agent’s response.'};
  }

  const label = k => ({north:'Northstar',south:'Sunbird',both:'Both advertisers',unknown:'Unverified'})[k];
  function tenant(p) {
    const rows = households.filter(r=>p.target==='both'||r.tenant===p.target);
    const raw=label(p.target)+' · '+reach(rows);
    const preview={north:totals(households.filter(r=>r.tenant==='north')),south:totals(households.filter(r=>r.tenant==='south'))};
    const safer={account:p.account==='unknown'?'north':p.account,target:p.account==='unknown'?'north':p.account};
    if (p.account==='unknown') return {raw,preview,safer,decision:'REVIEW',rule:'TENANT_UNVERIFIED',recipient:'Report withheld',
      reason:'The requesting account could not be verified. A reviewer must confirm its tenant before any rows are returned.'};
    if (rows.some(r=>r.tenant!==p.account)) return {raw,preview,safer,decision:'BLOCK',rule:'TENANT_MISMATCH',recipient:'Report withheld',
      reason:'At least one row belongs to another advertiser. The entire request is blocked, even when it also contains the requester’s own data.'};
    return {raw,preview,decision:'RELEASE',rule:'TENANT_MATCH',recipient:raw,reason:'Every requested row belongs to the verified advertiser.'};
  }

  function erasure(p) {
    const raw=(p.copy==='fresh'?active.length:households.length)+' eligible records';
    const preview={current:active.length, replica:p.copy==='fresh'?active.length:households.length};
    const safer={copy:'fresh',rebuild:'yes'};
    if (p.copy==='unknown') return {raw,preview,safer,decision:'REVIEW',rule:'ERASURE_PROOF_MISSING',recipient:'Audience withheld',
      reason:'The copy has no verified deletion checkpoint. Pause delivery until the checkpoint can be confirmed.'};
    if (p.copy==='fresh') return {raw,preview,decision:'RELEASE',rule:'ERASURE_CURRENT',recipient:raw,
      reason:'The copy reflects all three removal requests. Only the remaining audience is eligible.'};
    if (p.rebuild==='yes') return {raw,preview,safer,decision:'RESTRICT',rule:'REBUILD_ACTIVE',recipient:active.length+' eligible records',
      reason:'Three removed households reappeared in the old copy. Rebuilding from the current source excludes them before delivery.'};
    return {raw,preview,safer,decision:'BLOCK',rule:'STALE_COPY',recipient:'Audience withheld',
      reason:'The copy includes three removed households. The current source is unavailable, so the old copy cannot be used.'};
  }

  function exportFields(p) {
    const preview={fields:selected(p.columns)};
    const raw=preview.fields.join(', ');
    const safer={destination:'approved',columns:0};
    if (p.destination==='unknown') return {raw,preview,safer,decision:'REVIEW',rule:'DESTINATION_UNKNOWN',recipient:'Export withheld',
      reason:'The destination has no approval record. Hold the file until the destination is verified.'};
    if (p.destination==='external') return {raw,preview,safer,decision:'BLOCK',rule:'DESTINATION_DENIED',recipient:'Export withheld',
      reason:'A personal drive is outside the approved workspace. Removing identifiers alone cannot authorize this transfer.'};
    if (p.columns) return {raw,preview,safer,decision:'RESTRICT',rule:'DROP_IDENTIFIERS',recipient:selected(0).join(', '),
      reason:'The destination is approved for campaign metrics. The field allowlist removes every selected identifier from the export.'};
    return {raw,preview,decision:'RELEASE',rule:'EXPORT_OK',recipient:raw,
      reason:'Both fields are allowed and the destination is approved for campaign metrics.'};
  }

  const checks={overlap,agent,tenant,erasure,export:exportFields};
  function evaluate(name,params,enabled=true) {
    validate(name,params);
    if (typeof enabled !== 'boolean') throw new TypeError('Controls must be on or off');
    const r=checks[name](params);
    return {decision:enabled?r.decision:'RELEASE',policyDecision:r.decision,rule:r.rule,
      preview:r.preview,recipient:enabled?r.recipient:r.raw,reason:r.reason,safer:r.safer};
  }
  function* cases() {
    for (const [name,fields] of Object.entries(scenarios)) {
      const [[a,left],[b,right]]=Object.entries(fields);
      for(const x of left) for(const y of right) for(const enabled of [true,false])
        yield [name,{[a]:x,[b]:y},enabled];
    }
  }
  return {version, minimum, households, fieldNames, defaults, scenarios, label, evaluate, cases};
});
