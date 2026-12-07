import test from 'node:test';
import assert from 'node:assert/strict';
import { directoryHospitalPreference, journeyPhase } from '../services/hospitalPreference.js';
const pickup = { lat: 23.809, lng: 90.413 };
const hospital = {
  _id: '507f191e810c19729de860ea',
  name: 'Example hospital',
  location: { type: 'Point', coordinates: [90.420, 23.816] },
  verificationState: 'unverified',
};
test('a nearby directory hospital produces a safe server-side preference', () => {
  const choice = directoryHospitalPreference(hospital, pickup);
  assert.equal(choice.name, 'Example hospital');
  assert.equal(choice.lat, 23.816);
  assert.equal(choice.lng, 90.420);
  assert.equal(choice.source, 'reporter_selected');
});
test('missing or distant hospital does not prevent SOS and is not selected', () => {
  assert.equal(directoryHospitalPreference(null, pickup), null);
  assert.equal(directoryHospitalPreference({ ...hospital, location: { coordinates: [91.9, 25.4] } }, pickup), null);
  assert.equal(directoryHospitalPreference({ ...hospital, location: { coordinates: ['bad', 23.8] } }, pickup), null);
});
test('preselected hospital does not skip the patient pickup navigation phase', () => {
  for (const status of ['ASSIGNED','EN_ROUTE','ARRIVED']) assert.equal(journeyPhase(status), 'to_patient');
  assert.equal(journeyPhase('TRANSPORTING'), 'to_hospital');
});
