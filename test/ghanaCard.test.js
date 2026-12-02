import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeGhanaCardNumber } from '../src/lib/ghanaCard.js';

test('normalizes Ghana Card numbers to the standard format', () => {
  assert.equal(normalizeGhanaCardNumber('GHA-123456789-0'), 'GHA-123456789-0');
  assert.equal(normalizeGhanaCardNumber('gha1234567890'), 'GHA-123456789-0');
  assert.equal(normalizeGhanaCardNumber(' 123 456 789 0 '), 'GHA-123456789-0');
  assert.equal(normalizeGhanaCardNumber('GHA 123456789 0'), 'GHA-123456789-0');
});

test('rejects Ghana Card numbers with invalid prefixes or digit counts', () => {
  assert.equal(normalizeGhanaCardNumber('GHB-123456789-0'), null);
  assert.equal(normalizeGhanaCardNumber('GHA-12345678-0'), null);
  assert.equal(normalizeGhanaCardNumber('GHA-123456789-00'), null);
});
