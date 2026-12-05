import mongoose from 'mongoose';
import { z } from 'zod';
import {
  Driver,
  Assignment,
  Emergency,
  Hospital,
  IncidentEvent,
  Ambulance,
  FareQuote,
} from '../models/index.js';
import { check, pointOf } from '../services/domain.js';
import { nearbyHospitals, tripRoute } from '../services/tripRouting.js';
import { notifyUser } from '../sockets/realtime.js';
import {
  buildFareQuoteSnapshot,
  customerFareQuote,
} from '../services/fareService.js';

const selectionSchema = z.discriminatedUnion('source', [
  z
    .object({
      source: z.literal('directory'),
      hospitalId: z.string().regex(/^[0-9a-f]{24}$/i),
    })
    .strict(),
  z
    .object({
      source: z.literal('manual'),
      name: z.string().trim().min(2).max(130),
      address: z.string().trim().max(200).optional(),
      lat: z.number().finite().min(20.5).max(26.7),
      lng: z.number().finite().min(88).max(92.7),
    })
    .strict(),
]);

async function ownedAssignment(req, active = true) {
  const id = req.params.assignmentId;
  check(mongoose.isValidObjectId(id), 400, 'Invalid trip ID');
  const driver = await Driver.findOne({ userId: req.user._id })
    .select('_id approval')
    .lean();
  check(
    driver && driver.approval === 'approved',
    403,
    'Approved driver account required',
  );
  const filter = { _id: id, driverId: driver._id };
  if (active) filter.active = true;
  const assignment = await Assignment.findOne(filter).lean();
  check(assignment, 404, 'Trip not found');
  return assignment;
}

export async function driverTripRoute(req, res, next) {
  try {
    res.json(await tripRoute(await ownedAssignment(req, false)));
  } catch (err) {
    next(err);
  }
}

export async function driverNearbyHospitals(req, res, next) {
  try {
    const trip = await ownedAssignment(req);
    const incident = await Emergency.findById(trip.emergencyId)
      .select('incidentLocation')
      .lean();
    check(incident, 404, 'Emergency not found');
    res.json(await nearbyHospitals(incident.incidentLocation));
  } catch (err) {
    next(err);
  }
}

export async function selectTripHospital(req, res, next) {
  try {
    const input = selectionSchema.parse(req.body);
    const trip = await ownedAssignment(req);
    check(
      ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'TRANSPORTING'].includes(trip.status),
      409,
      'This trip cannot change hospitals',
    );

    let destination;
    let selectedHospitalId = null;
    if (input.source === 'directory') {
      const hospital = await Hospital.findById(input.hospitalId).lean();
      check(
        hospital?.location?.coordinates?.length === 2 && hospital.name,
        404,
        'Hospital not found',
      );
      selectedHospitalId = hospital._id;
      destination = {
        name: hospital.name,
        lat: hospital.location.coordinates[1],
        lng: hospital.location.coordinates[0],
        address: hospital.address || '',
        source: 'hospital_directory',
        phone: hospital.contact || '',
        verificationState: hospital.verificationState || 'unverified',
      };
    } else {
      destination = {
        name: input.name,
        lat: input.lat,
        lng: input.lng,
        address: input.address || '',
        source: 'driver_entered',
        verificationState: 'unverified',
      };
    }

    const [emergency, ambulance] = await Promise.all([
      Emergency.findById(trip.emergencyId)
        .select('reporterId incidentLocation')
        .lean(),
      Ambulance.findById(trip.ambulanceId).select('type').lean(),
    ]);
    check(
      emergency && ambulance,
      404,
      'Trip pricing information is unavailable',
    );

    // Recalculate against the driver's selected hospital. The routing/fare estimate
    // is best-effort and must never prevent a driver from recording a destination.
    let quoteData = null;
    try {
      quoteData = await buildFareQuoteSnapshot({
        emergency,
        ambulanceType: ambulance.type,
        reporterId: emergency.reporterId,
        driverId: trip.driverId,
        providerId: trip.providerId,
        ambulanceId: trip.ambulanceId,
        destination: {
          ...destination,
          destinationType:
            destination.source === 'driver_entered'
              ? 'MANUAL_HOSPITAL'
              : 'SELECTED_HOSPITAL',
          hospitalId: selectedHospitalId,
        },
        quoteReason: 'HOSPITAL_SELECTED',
      });
    } catch (error) {
      console.warn(
        'Could not refresh fare estimate for selected hospital:',
        error.message,
      );
    }

    let newFareQuoteId = null;
    await mongoose.connection.transaction(async (session) => {
      const current = await Assignment.findOne({
        _id: trip._id,
        driverId: trip.driverId,
        active: true,
        status: { $in: ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'TRANSPORTING'] },
      }).session(session);
      check(current, 409, 'Trip changed; refresh and try again');

      if (current.fareQuoteId) {
        await FareQuote.updateOne(
          { _id: current.fareQuoteId, quoteStatus: 'ACCEPTED' },
          { $set: { quoteStatus: 'SUPERSEDED' } },
          { session },
        );
      }

      if (quoteData) {
        const [quote] = await FareQuote.create(
          [
            {
              ...quoteData,
              assignmentId: current._id,
              quoteStatus: 'ACCEPTED',
            },
          ],
          { session },
        );
        newFareQuoteId = quote._id;
      }

      current.destinationHospital = destination;
      current.selectedHospitalId = selectedHospitalId;
      current.fareQuoteId = newFareQuoteId;
      await current.save({ session });

      await IncidentEvent.create(
        [
          {
            emergencyId: trip.emergencyId,
            actorId: req.user._id,
            eventType: 'HOSPITAL_SELECTED',
            metadata: {
              name: destination.name,
              source: destination.source,
              fareEstimateUpdated: Boolean(newFareQuoteId),
            },
          },
        ],
        { session },
      );
    });

    const emergencyOwner = await Emergency.findById(trip.emergencyId)
      .select('reporterId')
      .lean();
    if (emergencyOwner)
      notifyUser(emergencyOwner.reporterId, 'incident:changed', {
        incidentId: String(trip.emergencyId),
      });
    notifyUser(req.user._id, 'dispatch:changed');
    const savedQuote = newFareQuoteId
      ? await FareQuote.findById(newFareQuoteId).lean()
      : null;
    res.json({
      ok: true,
      hospital: destination,
      fareQuote: customerFareQuote(savedQuote),
    });
  } catch (err) {
    next(err);
  }
}

export async function reporterTripRoute(req, res, next) {
  try {
    const incident = await Emergency.findOne({
      _id: req.params.incidentId,
      reporterId: req.user._id,
    }).lean();
    check(incident, 404, 'Emergency not found');
    check(incident.assignmentId, 404, 'No ambulance assigned yet');
    const assignment = await Assignment.findById(incident.assignmentId).lean();
    check(assignment, 404, 'Trip not found');
    res.json(await tripRoute(assignment, incident));
  } catch (err) {
    next(err);
  }
}

export async function reporterNearbyHospitals(req, res, next) {
  try {
    const incident = await Emergency.findOne({
      _id: req.params.incidentId,
      reporterId: req.user._id,
    })
      .select('incidentLocation')
      .lean();
    check(incident, 404, 'Emergency not found');
    res.json(await nearbyHospitals(incident.incidentLocation, 6));
  } catch (err) {
    next(err);
  }
}
