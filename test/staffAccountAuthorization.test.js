import assert from 'node:assert/strict';
import test from 'node:test';
import { canProvisionStaffAccount } from '../src/lib/staffAccountAuthorization.js';

test('an existing unverified account cannot be promoted to staff', () => {
  assert.equal(canProvisionStaffAccount({
    emailVerified: false,
    createdDuringInvitation: false
  }), false);
});

test('verified and invitation-created accounts can be provisioned', () => {
  assert.equal(canProvisionStaffAccount({
    emailVerified: true,
    createdDuringInvitation: false
  }), true);
  assert.equal(canProvisionStaffAccount({
    emailVerified: false,
    createdDuringInvitation: true
  }), true);
});

test('an already provisioned staff account can receive a new setup invitation', () => {
  assert.equal(canProvisionStaffAccount({
    emailVerified: false,
    createdDuringInvitation: false,
    alreadyProvisionedStaff: true
  }), true);
});
