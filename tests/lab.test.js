'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const lab = require('../demo/engine.js');
const audit = require('../demo/audit.js');
const cut = (omit,history='base') => lab.evaluate('overlap',{omit,history});

test('One known household changes the campaign reach', () => {
  const r = cut(1);
  assert.deepEqual(r.preview.a,{size:120,reached:78});
  assert.deepEqual(r.preview.b,{size:119,reached:77});
  assert.equal(r.decision,'BLOCK');
  assert.equal(r.recipient,'Report B withheld');
  assert.equal(lab.evaluate('overlap',lab.defaults.overlap,false).recipient,'77 of 119 households reached');
});

test('Nested cuts respect previous releases, exact repeats, and the boundary', () => {
  for (const [history, cases] of Object.entries({
    base: {0:'RELEASE',1:'BLOCK',9:'BLOCK',10:'RELEASE',11:'RELEASE',30:'RELEASE'},
    prior: {0:'RELEASE',9:'BLOCK',10:'RELEASE',11:'BLOCK',19:'BLOCK',20:'RELEASE'},
    missing: {0:'REVIEW',10:'REVIEW',30:'REVIEW'}
  })) for (const [n,result] of Object.entries(cases)) {
    assert.equal(cut(Number(n),history).decision,result);
  }
  assert.equal(cut(11,'prior').preview.smallest,1);
  assert.equal(cut(11).preview.smallest,11);
});

test('Withheld responses and projections never include the denied fields', () => {
  const partial = lab.evaluate('agent',lab.defaults.agent);
  assert.equal(partial.recipient,'78 of 120 households reached');
  assert.equal(lab.evaluate('agent',{request:'identity',grant:'valid'}).recipient,'No tool output');
  assert.equal(lab.evaluate('agent',{request:'summary',grant:'expired'}).decision,'BLOCK');
  assert.equal(lab.evaluate('tenant',{account:'south',target:'both'}).recipient,'Report withheld');
  assert.equal(lab.evaluate('erasure',lab.defaults.erasure).recipient,'117 eligible records');
  assert.equal(lab.evaluate('erasure',{copy:'stale',rebuild:'no'}).decision,'BLOCK');
  assert.equal(lab.evaluate('export',{columns:7,destination:'approved'}).recipient,'Campaign, Impressions');
  assert.equal(lab.evaluate('export',{columns:0,destination:'external'}).decision,'BLOCK');
});

test('Suggested alternatives pass and bypass preserves the policy verdict', () => {
  const grid = [...lab.cases()];
  assert.equal(grid.length,282);
  for (const [name,input,enabled] of grid) {
    const r = lab.evaluate(name,input,enabled);
    assert.equal(r.policyDecision,lab.evaluate(name,input,true).decision);
    if (!enabled) assert.equal(r.decision,'RELEASE');
    if (r.policyDecision!=='RELEASE') assert.equal(lab.evaluate(name,r.safer).decision,'RELEASE');
  }
});

test('Reject malformed, out-of-range or unexpected inputs', () => {
  for (const args of [['unknown',{}],['__proto__',{}],[['agent'],lab.defaults.agent],
      ['agent',null],['export',{columns:8,destination:'approved'}],
      ['tenant',{...lab.defaults.tenant,override:true}],['agent',lab.defaults.agent,1]]) {
    assert.throws(()=>lab.evaluate(...args),TypeError);
  }
  for (const n of ['1',1.5,-1,31,NaN]) assert.throws(()=>cut(n),TypeError);
});

test('Receipt replay verifies the fixture, policy and sequence', async () => {
  const t='2026-12-18T00:00:00.000Z';
  const a=await audit.create(audit.genesis,1,'overlap',lab.defaults.overlap,true,t);
  const b=await audit.create(a.digest,2,'agent',lab.defaults.agent,false,t);
  assert.equal(await audit.verify([a,b]),true);
  assert.equal(await audit.verify([]),false);
  assert.equal(await audit.verify([b,a]),false);
  assert.equal(await audit.verify([b]),false);
  assert.equal(await audit.verify([a]),true); // A prefix needs an external anchor to detect truncation.
  assert.match(audit.markdown([a,b]),/Policy result \*\*RESTRICT\*\*/);
  assert.equal(await audit.hash({b:2,a:1}),await audit.hash({a:1,b:2}));
  for (const change of [{enabled:false},{extra:1},{time:'bad'},{snapshot:b.digest},
      {params:{...a.params,omit:9}},{rule:'GROUPS_PASS'},{version:'unknown'}]) {
    assert.equal(await audit.verify([{...a,...change},b]),false);
  }
  const {digest,...counterfeit} = a;
  counterfeit.decision='RELEASE';
  assert.equal(await audit.verify([{...counterfeit,digest:await audit.hash(counterfeit)}]),false);
});
