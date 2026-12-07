import { haversineMeters } from './geoDistance.js';

export const MAX_PREFERRED_HOSPITAL_DISTANCE_METERS = 80_000;

// Make a stable, patient-visible snapshot. The client cannot supply the
// hospital coordinates or verification state; all values come from Atlas.
export function directoryHospitalPreference(hospital, pickup) {
  const [lng, lat] = hospital?.location?.coordinates || [];
  if (!hospital?.name || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      !Number.isFinite(pickup?.lat) || !Number.isFinite(pickup?.lng) ||
      lat < 20.5 || lat > 26.7 || lng < 88 || lng > 92.7 ||
      haversineMeters(pickup, { lat, lng }) > MAX_PREFERRED_HOSPITAL_DISTANCE_METERS) return null;
  return {
    name: String(hospital.name).slice(0, 130),
    address: String(hospital.address || '').slice(0, 200),
    lat, lng,
    phone: String(hospital.contact || '').slice(0, 40),
    source: 'reporter_selected',
    verificationState: String(hospital.verificationState || 'unverified').slice(0, 60),
  };
}

// A preference is NEVER permission to skip the pickup stage.
export function journeyPhase(status) {
  return status === 'TRANSPORTING' ? 'to_hospital' : 'to_patient';
}
