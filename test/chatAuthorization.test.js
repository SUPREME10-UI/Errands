import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessChatChannel,
  canAccessStaffDirectChat,
  chatChannels,
} from '../src/lib/chatAuthorization.js';

const order = { userId: 'client-1', riderId: 'rider-1' };

test('clients can access only their own front desk and assigned rider chats', () => {
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, order, chatChannels.FRONT_DESK), true);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, order, chatChannels.RIDER), true);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-2' }, order, chatChannels.FRONT_DESK), false);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, { ...order, riderId: null }, chatChannels.RIDER), false);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, order, chatChannels.ADMIN_FRONT_DESK), false);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, order, chatChannels.ADMIN_RIDER), false);
});

test('front desk can access client and admin chats, but not rider chats', () => {
  assert.equal(canAccessChatChannel({ role: 'employee' }, order, chatChannels.FRONT_DESK), true);
  assert.equal(canAccessChatChannel({ role: 'employee' }, order, chatChannels.ADMIN_FRONT_DESK), true);
  assert.equal(canAccessChatChannel({ role: 'employee' }, order, chatChannels.RIDER), false);
  assert.equal(canAccessChatChannel({ role: 'employee' }, order, chatChannels.ADMIN_RIDER), false);
});

test('a rider can access client and admin chats only for their assigned order', () => {
  assert.equal(canAccessChatChannel({ role: 'rider', riderId: 'rider-1' }, order, chatChannels.RIDER), true);
  assert.equal(canAccessChatChannel({ role: 'rider', riderId: 'rider-1' }, order, chatChannels.ADMIN_RIDER), true);
  assert.equal(canAccessChatChannel({ role: 'rider', riderId: 'rider-1' }, order, chatChannels.FRONT_DESK), false);
  assert.equal(canAccessChatChannel({ role: 'rider', riderId: 'rider-1' }, order, chatChannels.ADMIN_FRONT_DESK), false);
  assert.equal(canAccessChatChannel({ role: 'rider', riderId: 'rider-2' }, order, chatChannels.RIDER), false);
});

test('admins can access internal staff chats but not client conversations', () => {
  assert.equal(canAccessChatChannel({ role: 'admin' }, order, chatChannels.ADMIN_FRONT_DESK), true);
  assert.equal(canAccessChatChannel({ role: 'admin' }, order, chatChannels.ADMIN_RIDER), true);
  assert.equal(canAccessChatChannel({ role: 'admin' }, order, chatChannels.STAFF_DIRECT), false);
  assert.equal(canAccessChatChannel({ role: 'admin' }, order, chatChannels.FRONT_DESK), false);
  assert.equal(canAccessChatChannel({ role: 'admin' }, order, chatChannels.RIDER), false);
  assert.equal(canAccessChatChannel({ role: 'admin' }, { ...order, riderId: null }, chatChannels.ADMIN_RIDER), false);
  assert.equal(canAccessChatChannel({ role: 'user', uid: 'client-1' }, order, 'other'), false);
});

test('direct staff chats are available only to admins and the matching staff account', () => {
  const employee = { id: 'employee-1', staffType: 'employee' };
  const rider = { id: 'rider-1', staffType: 'rider' };

  assert.equal(canAccessStaffDirectChat({ role: 'admin' }, employee), true);
  assert.equal(canAccessStaffDirectChat({ role: 'employee', staffId: 'employee-1' }, employee), true);
  assert.equal(canAccessStaffDirectChat({ role: 'employee', staffId: 'employee-2' }, employee), false);
  assert.equal(canAccessStaffDirectChat({ role: 'rider', staffId: 'rider-1' }, rider), true);
  assert.equal(canAccessStaffDirectChat({ role: 'employee', staffId: 'rider-1' }, rider), false);
  assert.equal(canAccessStaffDirectChat({ role: 'user', staffId: 'employee-1' }, employee), false);
});
