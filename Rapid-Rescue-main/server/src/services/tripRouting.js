import { Assignment, Driver, Emergency, Hospital } from '../models/index.js';
import { check, latLng, distance } from './domain.js';
import { roadRoute, validLocation } from './roadRouting.js';
import { journeyPhase } from './hospitalPreference.js';

const LOCATION_FRESH_MS = 90_000;

export async function tripRoute(assignment, emergency = null) {
  const incident =
    emergency ||
    (await Emergency.findById(assignment.emergencyId)
      .select('incidentLocation state')
      .lean());
  check(incident, 404, 'Emergency request not found');
  const driver = await Driver.findById(assignment.driverId)
    .select('location lastLocationAt locationAccuracyMeters')
    .lean();
  const lastGps = driver?.lastLocationAt
    ? new Date(driver.lastLocationAt).getTime()
    : 0;
  const fresh =
    lastGps > 0 &&
    Date.now() - lastGps <= LOCATION_FRESH_MS &&
    driver?.location?.coordinates?.length === 2;
  const from = fresh ? latLng(driver.location) : null;
  // Even if the Reporter preselects a hospital, the first journey is to the patient.
  const goingToHospital = journeyPhase(assignment.status) === 'to_hospital';
  const hospital = assignment.destinationHospital || null;
  const to =
    goingToHospital && validLocation(hospital)
      ? { lat: hospital.lat, lng: hospital.lng }
      : latLng(incident.incidentLocation);
  const route = from && validLocation(to) ? await roadRoute(from, to) : null;
  return {
    phase: goingToHospital ? 'to_hospital' : 'to_patient',
    from,
    to,
    route,
    destination: goingToHospital
      ? {
          type: 'hospital',
          name: hospital?.name || 'Selected hospital',
          address: hospital?.address || '',
          lat: to.lat,
          lng: to.lng,
        }
      : { type: 'patient', name: 'Patient location', lat: to.lat, lng: to.lng },
    locationRecordedAt: fresh ? driver.lastLocationAt : null,
    message: fresh
      ? route?.note || ''
      : 'Waiting for a fresh driver GPS position.',
  };
}

export async function nearbyHospitals(incidentLocation, limit = 12) {
  const coordinates = incidentLocation?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return [];
  const origin = latLng(incidentLocation);
  // Requires the 2dsphere index on hospitals.location (initialized at startup).
  const results = await Hospital.find({
    location: { $near: { $geometry: incidentLocation, $maxDistance: 80_000 } },
    name: { $type: 'string', $ne: '' },
  })
    .select(
      'name address contact source sourceUrl facilities location verificationState ownership',
    )
    .limit(limit)
    .lean();
  return results.map((h) => ({
    _id: h._id,
    name: h.name,
    address: h.address || '',
    contact: h.contact || '',
    source: h.source || '',
    sourceUrl: h.sourceUrl || '',
    verificationState: h.verificationState || 'unverified',
    lat: h.location.coordinates[1],
    lng: h.location.coordinates[0],
    distanceMeters: Math.round(distance(origin, latLng(h.location))),
  }));
}
