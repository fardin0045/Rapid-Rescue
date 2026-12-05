import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceAmounts } from '../services/invoiceMath.js';

const quote = {
  estimatedTotalPaisa: 45000,
  baseFarePaisa: 30000,
  distanceChargePaisa: 15000,
  billableKilometers: 6,
  waitingPerMinutePaisa: 500,
  commissionRateBps: 1000,
};

test('final invoice adds configured waiting time and recalculates commission', () => {
  const result = calculateInvoiceAmounts({
    quote,
    arrivedAt: '2026-11-30T10:00:00.000Z',
    transportingAt: '2026-11-30T10:04:01.000Z',
  });
  assert.equal(result.waitingMinutes, 5);
  assert.equal(result.waitingChargePaisa, 2500);
  assert.equal(result.finalTotalPaisa, 47500);
  assert.equal(result.platformCommissionPaisa, 4750);
  assert.equal(result.providerNetPaisa, 42750);
  assert.equal(result.lineItems.at(-1).code, 'WAITING');
});

test('zero waiting rate does not add a waiting line item', () => {
  const result = calculateInvoiceAmounts({
    quote: { ...quote, waitingPerMinutePaisa: 0 },
    arrivedAt: '2026-11-30T10:00:00.000Z',
    transportingAt: '2026-11-30T10:20:00.000Z',
  });
  assert.equal(result.finalTotalPaisa, 45000);
  assert.equal(result.waitingChargePaisa, 0);
  assert.equal(result.lineItems.some(item => item.code === 'WAITING'), false);
});

test('invoice calculation rejects invalid quote amounts', () => {
  assert.throws(() => calculateInvoiceAmounts({ quote: { ...quote, estimatedTotalPaisa: -1 } }), /valid accepted fare quote/);
});
