import test from 'node:test';
import assert from 'node:assert/strict';
import { isRiderAssignedToOrder } from '../src/lib/riderAuthorization.js';

test('rider assignment is determined by stable profile ID, not display name', () => {
  assert.equal(
    isRiderAssignedToOrder({ id: 'rider-1', name: 'Updated Name' }, { riderId: 'rider-1', riderName: 'Old Name' }),
    true
  );
  assert.equal(
    isRiderAssignedToOrder({ id: 'rider-2', name: 'Kofi Mensah' }, { riderId: 'rider-1', riderName: 'Kofi Mensah' }),
    false
  );
});

test('an order without a linked rider ID is not assigned to a rider', () => {
  assert.equal(isRiderAssignedToOrder({ id: 'rider-1' }, { riderName: 'Kofi Mensah' }), false);
  assert.equal(isRiderAssignedToOrder(null, { riderId: 'rider-1' }), false);
});
