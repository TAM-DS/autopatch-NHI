'use strict';
const fs = require('node:fs');
const audit = require('./demo/audit.js');

async function run() {
  const [file, anchor, extra] = process.argv.slice(2);
  if (!file || extra !== undefined || (anchor !== undefined && !/^[a-f0-9]{64}$/.test(anchor))) {
    throw Error('Usage: node verify.js glasshouse-audit.json [trusted-final-digest]');
  }
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!await audit.verify(rows)) throw Error('Receipt chain or decision replay failed');
  const head = rows.at(-1).digest;
  if (anchor && anchor !== head) throw Error('Final digest differs from the trusted value');
  console.log('Verified', rows.length, 'synthetic decision(s). Final digest', head);
  console.log(anchor ? 'Trusted digest matches.' : 'No trusted digest supplied. Completeness and origin are unverified.');
}
run().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
