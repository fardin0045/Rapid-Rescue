import mongoose from 'mongoose';
import { z } from 'zod';
import { Driver, Assignment, Emergency, Hospital, IncidentEvent } from '../models/index.js';
import { check, pointOf } from '../services/domain.js';
import { nearbyHospitals, tripRoute } from '../services/tripRouting.js';
import { notifyUser } from '../sockets/realtime.js';

const selectionSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('directory'), hospitalId: z.string().regex(/^[0-9a-f]{24}$/i) }).strict(),
  z.object({ source: z.literal('manual'), name: z.string().trim().min(2).max(130),
    address: z.string().trim().max(200).optional(),
    lat: z.number().finite().min(20.5).max(26.7),
    lng: z.number().finite().min(88).max(92.7) }).strict(),
]);

async function ownedAssignment(req, active = true) {
  const id = req.params.assignmentId;
  check(mongoose.isValidObjectId(id), 400, 'Invalid trip ID');
  const driver = await Driver.findOne({ userId: req.user._id }).select('_id approval').lean();
  check(driver && driver.approval === 'approved', 403, 'Approved driver account required');
  const filter = { _id: id, driverId: driver._id };
  if (active) filter.active = true;
  const assignment = await Assignment.findOne(filter).lean();
  check(assignment, 404, 'Trip not found');
  return assignment;
}

export async function driverTripRoute(req, res, next) {
  try { res.json(await tripRoute(await ownedAssignment(req, false))); }
  catch (err) { next(err); }
}

export async function driverNearbyHospitals(req, res, next) {
  try {
    const trip = await ownedAssignment(req);
    const incident = await Emergency.findById(trip.emergencyId).select('incidentLocation').lean();
    check(incident, 404, 'Emergency not found');
    res.json(await nearbyHospitals(incident.incidentLocation));
  } catch (err) { next(err); }
}

export async function selectTripHospital(req, res, next) {
  try {
    const input = selectionSchema.parse(req.body);
    const trip = await ownedAssignment(req);
    check(['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'TRANSPORTING'].includes(trip.status),
      409, 'This trip cannot change hospitals');
    let destination;
    let selectedHospitalId = null;
    if (input.source === 'directory') {
      const hospital = await Hospital.findById(input.hospitalId).lean();
      check(hospital?.location?.coordinates?.length === 2 && hospital.name, 404, 'Hospital not found');
      selectedHospitalId = hospital._id;
      destination = {
        name: hospital.name, lat: hospital.location.coordinates[1], lng: hospital.location.coordinates[0],
        address: hospital.address || '', source: 'hospital_directory',
        phone: hospital.contact || '', verificationState: hospital.verificationState || 'unverified',
      };
    } else {
      destination = { name: input.name, lat: input.lat, lng: input.lng,
        address: input.address || '', source: 'driver_entered', verificationState: 'unverified' };
    }
    // Conditional update blocks changes if the trip was completed meanwhile.
    const saved = await Assignment.findOneAndUpdate({
      _id: trip._id, driverId: trip.driverId, active: true,
      status: { $in: ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'TRANSPORTING'] },
    }, { $set: { destinationHospital: destination, selectedHospitalId } }, { new: true });
    check(saved, 409, 'Trip changed; refresh and try again');
    await IncidentEvent.create({ emergencyId: trip.emergencyId, actorId: req.user._id,
      eventType: 'HOSPITAL_SELECTED', metadata: { name: destination.name, source: destination.source } });
    const emergency = await Emergency.findById(trip.emergencyId).select('reporterId').lean();
    if (emergency) notifyUser(emergency.reporterId, 'incident:changed', { incidentId: String(emergency._id) });
    notifyUser(req.user._id, 'dispatch:changed');
    res.json({ ok: true, hospital: destination });
  } catch (err) { next(err); }
}

export async function reporterTripRoute(req, res, next) {
  try {
    const incident = await Emergency.findOne({ _id: req.params.incidentId,
      reporterId: req.user._id }).lean();
    check(incident, 404, 'Emergency not found');
    check(incident.assignmentId, 404, 'No ambulance assigned yet');
    const assignment = await Assignment.findById(incident.assignmentId).lean();
    check(assignment, 404, 'Trip not found');
    res.json(await tripRoute(assignment, incident));
  } catch (err) { next(err); }
}

export async function reporterNearbyHospitals(req, res, next) {
  try {
    const incident = await Emergency.findOne({ _id: req.params.incidentId,
      reporterId: req.user._id }).select('incidentLocation').lean();
    check(incident, 404, 'Emergency not found');
    res.json(await nearbyHospitals(incident.incidentLocation, 6));
  } catch (err) { next(err); }
}
