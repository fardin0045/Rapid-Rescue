import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceAmounts } from '../services/invoiceMath.js';

const quote = {
  estimatedTotalTaka: 450,
  baseFareTaka: 300,
  distanceChargeTaka: 150,
  billableKilometers: 6,
  waitingPerMinuteTaka: 5,
  commissionRateBps: 1000,
};

test('final invoice adds configured waiting time and recalculates commission', () => {
  const result = calculateInvoiceAmounts({ quote, arrivedAt: '2026-11-30T10:00:00.000Z', transportingAt: '2026-11-30T10:04:01.000Z' });
  assert.equal(result.waitingMinutes, 5);
  assert.equal(result.waitingChargeTaka, 25);
  assert.equal(result.finalTotalTaka, 475);
  assert.equal(result.platformCommissionTaka, 47.5);
  assert.equal(result.providerNetTaka, 427.5);
  assert.equal(result.lineItems.at(-1).code, 'WAITING');
});

test('zero waiting rate does not add a waiting line item', () => {
  const result = calculateInvoiceAmounts({ quote: { ...quote, waitingPerMinuteTaka: 0 }, arrivedAt: '2026-11-30T10:00:00.000Z', transportingAt: '2026-11-30T10:20:00.000Z' });
  assert.equal(result.finalTotalTaka, 450);
  assert.equal(result.waitingChargeTaka, 0);
  assert.equal(result.lineItems.some(item => item.code === 'WAITING'), false);
});

test('invoice math handles a fractional waiting charge and rounds commission', () => {
  const result = calculateInvoiceAmounts({ quote: { ...quote, estimatedTotalTaka: 450.25, waitingPerMinuteTaka: 0.15 }, arrivedAt: '2026-11-30T10:00:00.000Z', transportingAt: '2026-11-30T10:02:00.000Z' });
  assert.equal(result.waitingChargeTaka, 0.3);
  assert.equal(result.finalTotalTaka, 450.55);
  assert.equal(result.platformCommissionTaka, 45.06);
  assert.equal(result.providerNetTaka, 405.49);
});

test('invoice calculation rejects invalid quote amounts', () => {
  assert.throws(() => calculateInvoiceAmounts({ quote: { ...quote, estimatedTotalTaka: -1 } }), /valid accepted fare quote/);
});
