import assert from 'node:assert/strict';
import test from 'node:test';
import { cases } from './fixtures/sec-03-cases.js';

for (const [name, check] of cases) {
    test('SEC-03 | ' + name, () => assert.equal(check(), true));
}
