import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getServiceWorkflow,
  requiresDeliveryRoute,
  validateServiceRequest
} from '../src/lib/serviceWorkflows.js';

test('service aliases resolve to their specific workflow', () => {
  assert.equal(
    getServiceWorkflow('Property & House Management').id,
    'property'
  );
  assert.equal(
    getServiceWorkflow('Site Inspection Updates').id,
    'site'
  );
});

test('parcel requests require an item description and both route locations', () => {
  assert.equal(
    validateServiceRequest('Parcel Pickup & Delivery'),
    'Please provide: What needs to be collected?.'
  );
  assert.equal(
    validateServiceRequest('Parcel Pickup & Delivery', { itemDescription: 'Documents' }),
    'Please provide both pickup and destination locations for this transport request.'
  );
  assert.equal(
    validateServiceRequest('Parcel Pickup & Delivery', { itemDescription: 'Documents' }, 'Osu', 'East Legon'),
    ''
  );
});

test('property requests require the service type and a property address', () => {
  assert.equal(
    validateServiceRequest('Property & House Management'),
    'Please provide: What property support is needed?.'
  );
  assert.equal(
    validateServiceRequest('Property & House Management', { supportType: 'Tenant communication' }),
    'Please provide: Property address.'
  );
  assert.equal(
    validateServiceRequest('Property & House Management', {
      supportType: 'Tenant communication',
      serviceLocation: 'Osu, Accra'
    }),
    ''
  );
});

test('optional transport workflows only require a route when transport is selected', () => {
  const category = 'Personal Errands & Lifestyle Support';
  const details = { requestType: 'Personal assistance', requiresTransport: 'no' };

  assert.equal(requiresDeliveryRoute(category, details), false);
  assert.equal(validateServiceRequest(category, details), '');
  assert.equal(requiresDeliveryRoute(category, { ...details, requiresTransport: 'yes' }), true);
  assert.equal(
    validateServiceRequest(category, { ...details, requiresTransport: 'yes' }, 'Osu', ''),
    'Please provide both pickup and destination locations for this transport request.'
  );
  assert.equal(
    validateServiceRequest(category, { ...details, requiresTransport: 'yes' }, 'Osu', 'East Legon'),
    ''
  );
});

test('select fields reject values outside their offered options', () => {
  assert.equal(
    validateServiceRequest('Property & House Management', {
      supportType: 'Unlisted service',
      serviceLocation: 'Osu, Accra'
    }),
    'Please choose a valid option for what property support is needed?.'
  );
});
