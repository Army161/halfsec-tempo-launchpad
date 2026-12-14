// Unit checks for the agent API's rate limit and origin rule (audit M-5). No chain needed.
import assert from 'node:assert/strict';
import { rateLimited, originAllowed, RATE_LIMIT } from '../agent/http-server.mjs';

const t0 = 1_000_000;
for (let i = 0; i < RATE_LIMIT; i++) assert.equal(rateLimited('1.2.3.4', t0 + i), false);
assert.equal(rateLimited('1.2.3.4', t0 + 100), true, 'request over the limit is refused');
assert.equal(rateLimited('5.6.7.8', t0 + 100), false, 'other clients are unaffected');
assert.equal(rateLimited('1.2.3.4', t0 + 60_001), false, 'a new minute resets the count');

assert.equal(originAllowed(undefined, 'halfsec.app'), true, 'agents send no Origin');
assert.equal(originAllowed('https://halfsec.app', 'halfsec.app'), true);
assert.equal(originAllowed('http://localhost:5173', 'halfsec.app'), true);
assert.equal(originAllowed('https://evil.example', 'halfsec.app'), false);
assert.equal(originAllowed('not a url', 'halfsec.app'), false);
console.log('ok - limits: rate limit per client per minute, origin rule');
