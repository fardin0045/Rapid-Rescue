import { Emergency, IncidentEvent, Assignment, Driver, Provider, Ambulance } from '../models/index.js';
import { check } from './domain.js';

export async function incidentSnapshot(user, incidentId) {
  const incident = await Emergency.findOne({
    _id: incidentId, reporterId: user._id,
  }).lean();
  check(incident, 404, 'Incident not found');
  const events = await IncidentEvent.find({ emergencyId: incident._id })
    .sort({ createdAt: 1 }).lean();
  const assignment = incident.assignmentId
    ? await Assignment.findById(incident.assignmentId).lean()
    : null;
  if (!assignment) {
    return { ...incident, events, driver: null, provider: null,
      vehicle: null, driverLocation: null, hospital: null, assignmentStatus: null };
  }
  const [driver, provider, vehicle] = await Promise.all([
    Driver.findById(assignment.driverId).select('name approval location lastLocationAt locationAccuracyMeters').lean(),
    Provider.findById(assignment.providerId).select('name district').lean(),
    Ambulance.findById(assignment.ambulanceId).select('vehicleCode type').lean(),
  ]);
  const fresh = assignment.active && !['COMPLETED', 'CANCELLED', 'UNFULFILLED'].includes(incident.state) && driver?.lastLocationAt &&
    Date.now() - new Date(driver.lastLocationAt).getTime() <= 90_000 &&
    driver.location?.coordinates?.length === 2;
  return {
    ...incident, events,
    hospital: assignment.destinationHospital || null,
    assignmentStatus: assignment.status,
    driver: driver ? { _id: driver._id, name: driver.name, approval: driver.approval } : null,
    provider: provider ? { name: provider.name, district: provider.district } : null,
    vehicle: vehicle ? { vehicleCode: vehicle.vehicleCode, type: vehicle.type } : null,
    driverLocation: fresh ? {
      lng: driver.location.coordinates[0], lat: driver.location.coordinates[1],
      recordedAt: driver.lastLocationAt, accuracyMeters: driver.locationAccuracyMeters,
    } : null,
  };
}
