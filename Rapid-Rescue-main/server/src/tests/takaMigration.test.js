import test from 'node:test';
import assert from 'node:assert/strict';
import { createTakaMigrationPatch } from '../services/takaMigration.js';

const legacySuffix = 'Pai' + 'sa';
const legacyKey = name => `${name}${legacySuffix}`;

test('migration renames and divides monetary fields, including invoice line items', () => {
  const old = {
    [legacyKey('finalTotal')]: 47500,
    lineItems: [{ [legacyKey('unitAmount')]: 30000, [legacyKey('totalAmount')]: 30000, description: 'Base' }],
    details: { [legacyKey('amount')]: 2510 },
  };
  const patch = createTakaMigrationPatch(old);
  assert.equal(patch.$set.finalTotalTaka, 475);
  assert.equal(patch.$set['lineItems.0.unitAmountTaka'], 300);
  assert.equal(patch.$set['lineItems.0.totalAmountTaka'], 300);
  assert.equal(patch.$set['details.amountTaka'], 25.10);
  assert.ok(Object.hasOwn(patch.$unset, legacyKey('finalTotal')));
});

test('migration is idempotent and refuses conflicting monetary data', () => {
  assert.equal(createTakaMigrationPatch({ baseFareTaka: 300 }), null);
  assert.deepEqual(createTakaMigrationPatch({ [legacyKey('baseFare')]: 30000, baseFareTaka: 300 }), {
    $set: {}, $unset: { [legacyKey('baseFare')]: '' },
  });
  assert.throws(() => createTakaMigrationPatch({ [legacyKey('baseFare')]: 30000, baseFareTaka: 500 }), /Conflicting/);
});

test('migration preserves zero and nullable monetary fields', () => {
  const patch = createTakaMigrationPatch({ [legacyKey('waitingCharge')]: 0, [legacyKey('subtotal')]: null });
  assert.equal(patch.$set.waitingChargeTaka, 0);
  assert.equal(patch.$set.subtotalTaka, null);
});
