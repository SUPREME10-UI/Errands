import assert from 'node:assert/strict';
import test from 'node:test';
import { isAccountBoundToFirebaseIdentity } from '../src/lib/accountAuthorization.js';

test('account identity binding ignores email case and surrounding whitespace', () => {
  assert.equal(
    isAccountBoundToFirebaseIdentity(
      { email: ' Rider@example.com ' },
      { email: 'rider@example.com' }
    ),
    true
  );
});

test('account identity binding rejects a caller-supplied victim email', () => {
  assert.equal(
    isAccountBoundToFirebaseIdentity(
      { email: 'victim@example.com' },
      { email: 'attacker@example.com' }
    ),
    false
  );
});

test('account identity binding fails closed when the token has no email', () => {
  assert.equal(
    isAccountBoundToFirebaseIdentity({ email: 'rider@example.com' }, {}),
    false
  );
});
