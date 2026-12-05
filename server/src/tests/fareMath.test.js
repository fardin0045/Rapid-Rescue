import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFareAmounts } from '../services/fareMath.js';

test('basic fare rounds any partial kilometre up', () => {
  const result = calculateFareAmounts({
    distanceMeters: 5200, baseFarePaisa: 30000, perKmPaisa: 2500,
    minimumFarePaisa: 30000, commissionRateBps: 1000,
  });
  assert.equal(result.billableKilometers, 6);
  assert.equal(result.distanceChargePaisa, 15000);
  assert.equal(result.estimatedTotalPaisa, 45000);
  assert.equal(result.estimatedCommissionPaisa, 4500);
  assert.equal(result.estimatedProviderNetPaisa, 40500);
});

test('minimum fare applies when base plus distance is lower', () => {
  const result = calculateFareAmounts({
    distanceMeters: 1000, baseFarePaisa: 10000, perKmPaisa: 1000,
    minimumFarePaisa: 30000, commissionRateBps: 1000,
  });
  assert.equal(result.estimatedTotalPaisa, 30000);
  assert.equal(result.minimumFareApplied, true);
});

test('commission is calculated in integer paisa', () => {
  const result = calculateFareAmounts({
    distanceMeters: 0, baseFarePaisa: 10001, perKmPaisa: 0,
    minimumFarePaisa: 0, commissionRateBps: 1000,
  });
  assert.equal(result.estimatedCommissionPaisa, 1000);
  assert.equal(result.estimatedProviderNetPaisa, 9001);
});

test('invalid or unsafe fare inputs are rejected', () => {
  assert.throws(() => calculateFareAmounts({
    distanceMeters: -1, baseFarePaisa: 1, perKmPaisa: 1,
    minimumFarePaisa: 1, commissionRateBps: 1000,
  }), /non-negative safe integers/);
  assert.throws(() => calculateFareAmounts({
    distanceMeters: 1, baseFarePaisa: 1, perKmPaisa: 1,
    minimumFarePaisa: 1, commissionRateBps: 10001,
  }), /cannot exceed/);
});
