import mongoose from 'mongoose';
import { User, Emergency, IncidentEvent, DispatchOffer, Driver, FareQuote, Hospital } from '../models/index.js';
import { check, pointOf, latLng, distance, terminal } from '../services/domain.js';
import { emergencySchema, detailsSchema, cancellationSchema } from '../validation/emergencySchemas.js';
import { incidentSnapshot } from '../services/incidentSnapshot.js';
import { queueDispatch } from '../services/dispatchService.js';
import { notifyUser } from '../sockets/realtime.js';
import { nearbyHospitals } from '../services/tripRouting.js';
import { roadRoute } from '../services/roadRouting.js';
import { directoryHospitalPreference } from '../services/hospitalPreference.js';
import { z } from 'zod';

export async function myEmergencies(req, res, next) {
      try {
        const emergencies = await Emergency.find({
          reporterId: req.user._id,
        })
          .sort({ createdAt: -1 })
          .limit(100)
          .lean();

        res.status(200).json(emergencies);
      } catch (error) {
        next(error);
      }
}

// Reporters may browse nearby listed hospitals before pressing SOS.
// Selection is optional; hospital acceptance/capacity is never assumed.
const nearbyQuerySchema = z.object({
  lat: z.coerce.number().finite().min(20.5).max(26.7),
  lng: z.coerce.number().finite().min(88).max(92.7),
});

export async function hospitalsBeforeSos(req, res, next) {
  try {
    const location = nearbyQuerySchema.parse(req.query);
    res.json(await nearbyHospitals(pointOf(location), 8));
  } catch (error) { next(error); }
}

const previewQuerySchema = nearbyQuerySchema.extend({
  hospitalId: z.string().regex(/^[0-9a-f]{24}$/i),
});

export async function previewHospitalRoute(req, res, next) {
  try {
    const input = previewQuerySchema.parse(req.query);
    const hospital = await Hospital.findById(input.hospitalId)
      .select('name location').lean();
    check(hospital?.location?.coordinates?.length === 2 && hospital.name, 404, 'Hospital not found');
    const destination = latLng(hospital.location);
    check(distance(input, destination) <= 80_000, 400, 'Hospital is outside the nearby search area');
    const route = await roadRoute({ lat: input.lat, lng: input.lng }, destination);
    res.json({ route, destination: { ...destination, name: hospital.name } });
  } catch (error) { next(error); }
}

export async function createEmergency(req, res, next) {
      try {
        const data = emergencySchema.parse(
          req.body,
        );

        const recordedAt = new Date(
          data.locationRecordedAt,
        );

        const locationAge = Math.abs(
          Date.now() - recordedAt.getTime(),
        );

        check(
          locationAge <= 10 * 60 * 1000,
          400,
          "Location is too old. Update your map pin or GPS location.",
        );

        // A preferred hospital is a convenience, not a prerequisite for SOS.
        // Re-read the hospital on the server and never trust browser coordinates.
        let preferredHospitalId = null;
        let preferredHospital = null;
        if (data.preferredHospitalId) {
          const hospital = await Hospital.findById(data.preferredHospitalId)
            .select('name address location contact verificationState').lean();
          preferredHospital = directoryHospitalPreference(hospital, data);
          if (preferredHospital) preferredHospitalId = hospital._id;
        }

        let incidentId = null;

        // MongoDB Atlas transaction:
        // create the incident and initial event together.
        await mongoose.connection.transaction(
          async (session) => {

            // Serialize requests for this reporter.
            await User.updateOne(
              {
                _id: req.user._id,
              },
              {
                $inc: {
                  sosRevision: 1,
                },
              },
              {
                session,
              },
            );

            // Check for the same request key.
            let incident = await Emergency.findOne({
              reporterId: req.user._id,
              idempotencyKey: data.idempotencyKey,
            }).session(session);

            // Avoid creating another active emergency.
            if (!incident) {
              incident = await Emergency.findOne({
                reporterId: req.user._id,
                state: {
                  $nin: terminal,
                },
              })
                .sort({ createdAt: -1 })
                .session(session);
            }

            if (incident) {
              incidentId = incident._id;
              return;
            }

            // Create the incident in MongoDB Atlas.
            const created = await Emergency.create(
              [
                {
                  reporterId: req.user._id,

                  idempotencyKey:
                    data.idempotencyKey,

                  incidentLocation:
                    pointOf(data),

                  accuracyMeters:
                    data.accuracyMeters,

                  locationSource:
                    data.locationSource,

                  locationRecordedAt:
                    recordedAt,

                  district:
                    data.district,

                  preferredHospitalId,
                  preferredHospital,

                  state: 'CREATED',
                },
              ],
              { session },
            );

            incidentId = created[0]._id;

            // Create the incident's first timeline event.
            await IncidentEvent.create(
              [
                {
                  emergencyId: incidentId,
                  actorId: req.user._id,
                  eventType: "CREATED",

                  metadata: {
                    source: data.locationSource,
                    preferredHospitalSelected: Boolean(preferredHospitalId),
                    preferredHospitalName: preferredHospital?.name || null,
                  },
                },
              ],
              { session },
            );
          },
        );

        queueDispatch();
        return res.status(201).json(
          await incidentSnapshot(req.user, incidentId),
        );
      } catch (error) {
        next(error);
      }
}

export async function getEmergency(req, res, next) {
      try {
        const incident = await incidentSnapshot(
          req.user,
          req.params.incidentId,
        );

        res.json(incident);
      } catch (error) {
        next(error);
      }
}

export async function updateEmergencyDetails(req, res, next) {
      try {
        const data = detailsSchema.parse(
          req.body,
        );

        let incidentId;

        await mongoose.connection.transaction(
          async (session) => {
            const incident =
              await Emergency.findOneAndUpdate(
                {
                  _id: req.params.incidentId,
                  reporterId: req.user._id,
                },
                {
                  $set: data,
                },
                {
                  new: true,
                  runValidators: true,
                  session,
                },
              );

            check(
              incident,
              404,
              "Incident not found",
            );

            incidentId = incident._id;

            await IncidentEvent.create(
              [
                {
                  emergencyId: incidentId,
                  actorId: req.user._id,
                  eventType: "DETAILS_UPDATED",
                },
              ],
              { session },
            );
          },
        );

        res.json(
          await incidentSnapshot(
            req.user,
            incidentId,
          ),
        );
      } catch (error) {
        next(error);
      }
}

export async function cancelEmergency(req, res, next) {
      try {
        const data = cancellationSchema.parse(
          req.body,
        );

        let incidentId;
        let revokedDriverIds = [];

        await mongoose.connection.transaction(
          async (session) => {
            const incident =
              await Emergency.findOneAndUpdate(
                {
                  _id: req.params.incidentId,
                  reporterId: req.user._id,
                  state: { $in: ['CREATED', 'SEARCHING', 'OFFERED'] },
                  assignmentId: null,
                },

                {
                  $set: {
                    state: "CANCELLED",
                    cancelledAt: new Date(),
                    cancelReason: data.reason,
                  },
                  $inc: {
                    revision: 1,
                  },
                },

                {
                  new: true,
                  session,
                },
              );

            check(
              incident,
              409,
              "Only an unassigned request can be cancelled.",
            );

            incidentId = incident._id;

            const pending = await DispatchOffer.find({ emergencyId: incidentId, status: 'PENDING' })
              .select('_id driverId').session(session);
            revokedDriverIds = pending.map(o => o.driverId);
            const pendingOfferIds = pending.map(o => o._id);
            await DispatchOffer.updateMany({ emergencyId: incidentId, status: 'PENDING' },
              { $set: { status: 'REVOKED' } }, { session });
            if (pendingOfferIds.length) await FareQuote.updateMany({
              dispatchOfferId: { $in: pendingOfferIds }, quoteStatus: 'OFFERED',
            }, { $set: { quoteStatus: 'REVOKED' } }, { session });

            await IncidentEvent.create(
              [
                {
                  emergencyId: incidentId,
                  actorId: req.user._id,
                  eventType: "CANCELLED",
                  metadata: {
                    reason: data.reason,
                  },
                },
              ],
              { session },
            );
          },
        );

        if (revokedDriverIds.length) {
          const drivers = await Driver.find({ _id: { $in: revokedDriverIds } })
            .select('userId').lean();
          drivers.forEach(d => notifyUser(d.userId, 'dispatch:changed'));
        }
        notifyUser(req.user._id, 'incident:changed', { incidentId: String(incidentId) });
        queueDispatch();
        res.json(
          await incidentSnapshot(
            req.user,
            incidentId,
          ),
        );
      } catch (error) {
        next(error);
      }
}
