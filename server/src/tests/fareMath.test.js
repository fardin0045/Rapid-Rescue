import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFareAmounts } from '../services/fareMath.js';
import { takaToUnits, unitsToTaka, calculateCommissionTaka } from '../services/takaMath.js';

test('basic fare rounds any partial kilometre up', () => {
  const result = calculateFareAmounts({ distanceMeters: 5200, baseFareTaka: 300, perKmTaka: 25, minimumFareTaka: 300, commissionRateBps: 1000 });
  assert.equal(result.billableKilometers, 6);
  assert.equal(result.distanceChargeTaka, 150);
  assert.equal(result.estimatedTotalTaka, 450);
  assert.equal(result.estimatedCommissionTaka, 45);
  assert.equal(result.estimatedProviderNetTaka, 405);
});

test('minimum fare applies when base plus distance is lower', () => {
  const result = calculateFareAmounts({ distanceMeters: 1000, baseFareTaka: 100, perKmTaka: 10, minimumFareTaka: 300 });
  assert.equal(result.estimatedTotalTaka, 300);
  assert.equal(result.minimumFareApplied, true);
});

test('commission is rounded to two decimal places of Taka', () => {
  const result = calculateFareAmounts({ distanceMeters: 0, baseFareTaka: 100.01, perKmTaka: 0, minimumFareTaka: 0 });
  assert.equal(result.estimatedCommissionTaka, 10);
  assert.equal(result.estimatedProviderNetTaka, 90.01);
});

test('Taka arithmetic preserves fractional prices exactly', () => {
  const result = calculateFareAmounts({ distanceMeters: 2400, baseFareTaka: 100.25, perKmTaka: 12.10, minimumFareTaka: 0 });
  assert.equal(result.distanceChargeTaka, 36.3);
  assert.equal(result.estimatedTotalTaka, 136.55);
  assert.equal(result.estimatedCommissionTaka, 13.66);
  assert.equal(result.estimatedProviderNetTaka, 122.89);
});

test('invalid and overly precise Taka inputs are rejected', () => {
  assert.throws(() => calculateFareAmounts({ distanceMeters: -1, baseFareTaka: 1, perKmTaka: 1, minimumFareTaka: 1 }), /non-negative safe integer/);
  assert.throws(() => calculateFareAmounts({ distanceMeters: 1, baseFareTaka: 1, perKmTaka: 1, minimumFareTaka: 1, commissionRateBps: 10001 }), /cannot exceed/);
  assert.throws(() => takaToUnits(1.001), /two decimal places/);
  assert.equal(takaToUnits(300.75), 30075);
  assert.equal(unitsToTaka(30075), 300.75);
  assert.equal(calculateCommissionTaka(525.75, 1000), 52.58);
});
