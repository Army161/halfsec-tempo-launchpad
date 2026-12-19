// Checks that every contract call the app and the agent API make exists, with the same
// signature, in the compiled launchpad contract. The contracts live in their own private repo,
// so this is how the two repos stay in step: export the compiled ABI there and point this at it.
// Usage: node sim/check-abi.mjs (finds ../halfsec-contracts), or HALFSEC_CONTRACT_ABI=path/to/abi.json node sim/check-abi.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { ethers } = require('../app/vendor/ethers-6.13.4.umd.min.js');

// Default: the private contracts repo checked out next to this one.
const sibling = new URL('../../halfsec-contracts/abi/HalfsecLaunchpad.abi.json', import.meta.url);
const abiPath = process.env.HALFSEC_CONTRACT_ABI || (existsSync(sibling) ? sibling : null);
if (!abiPath) {
  console.log('skip - abi check: no contracts repo beside this one; set HALFSEC_CONTRACT_ABI to run it');
  process.exit(0);
}
const compiled = new ethers.Interface(JSON.parse(readFileSync(abiPath, 'utf8')));

function humanAbi(file, name) {
  const src = readFileSync(new URL(file, import.meta.url), 'utf8');
  const m = src.match(new RegExp(`${name} = \\[([\\s\\S]*?)\\n\\s*\\];`));
  assert.ok(m, `${name} not found in ${file}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

let checked = 0;
for (const [file, name] of [['../app/js/config.js', 'LAUNCHPAD_ABI'], ['../agent/tools.mjs', 'PAD_ABI']]) {
  const used = new ethers.Interface(humanAbi(file, name));
  used.forEachFunction((f) => {
    const real = compiled.getFunction(f.selector);
    assert.ok(real, `${file}: ${f.format()} is not in the contract`);
    assert.equal(real.outputs.length, f.outputs.length, `${file}: ${f.name} returns a different number of values`);
    checked++;
  });
  used.forEachEvent((e) => {
    assert.ok(compiled.getEvent(e.topicHash), `${file}: event ${e.format()} is not in the contract`);
    checked++;
  });
}
console.log(`ok - abi: ${checked} calls and events used by the app and agent API match the contract`);
