import mongoose from 'mongoose';
import {
  DispatchOffer, Driver, Emergency, IncidentEvent, User, FareQuote,
} from '../models/index.js';
import { config } from '../config/env.js';
import { check, distance, latLng } from './domain.js';
import { notifyUser } from '../sockets/realtime.js';
import { buildFareQuoteSnapshot } from './fareService.js';

const MAX_OFFERS = 4;
const MAX_WAIT_MS = 15 * 60 * 1000;
const MAX_ACCURACY = 200;
const INTERVAL_MS = 8_000;
let running = false;
let timer;
let queued;

// A driver must be approved, online, stationary enough for the location
// accuracy threshold, attached to an approved provider and a ready vehicle.
async function nearbyDrivers(incident, now) {
  const lastSeen = new Date(now.getTime() - config.freshnessMs);
  const origin = latLng(incident.incidentLocation);
  const used = await DispatchOffer.distinct('driverId', { emergencyId: incident._id });
  const unavailable = await DispatchOffer.distinct('driverId', {
    status: 'PENDING', expiresAt: { $gt: now },
  });
  const exclusions = [...new Set([...used, ...unavailable].map(String))];
  const radius = Math.min(100_000, Math.max(...config.radii.filter(r => Number.isFinite(r) && r > 0), 60_000));

  const matches = await Driver.find({
    _id: { $nin: exclusions },
    location: { $near: { $geometry: incident.incidentLocation, $maxDistance: radius } },
    approval: 'approved', availability: 'available', activeAssignmentId: null,
    simulated: { $ne: true }, staleFixture: { $ne: true }, paused: { $ne: true },
    locationAccuracyMeters: { $lte: MAX_ACCURACY },
    lastLocationAt: { $gte: lastSeen, $lte: now },
    lastHeartbeatAt: { $gte: lastSeen, $lte: now },
  })
    .limit(80)
    .populate('providerId', 'status')
    .populate('ambulanceId', 'vehicleCode type serviceStatus');

  const ids = matches.map(d => d.userId).filter(Boolean);
  const activeUsers = new Set((await User.find({ _id: { $in: ids }, active: true })
    .select('_id').lean()).map(u => String(u._id)));

  return matches
    .filter(d => activeUsers.has(String(d.userId)) &&
      d.providerId?.status === 'approved' && d.ambulanceId?.serviceStatus === 'ready')
    .slice(0, MAX_OFFERS)
    .map(d => ({ driver: d, meters: Math.round(distance(origin, latLng(d.location))) }));
}

async function incidentState(incident, state, eventType) {
  const result = await Emergency.findOneAndUpdate({
    _id: incident._id, state: incident.state, assignmentId: null,
  }, { $set: { state }, $inc: { revision: 1 } }, { new: true });
  if (result && eventType) {
    await IncidentEvent.create({ emergencyId: incident._id, eventType });
    notifyUser(incident.reporterId, 'incident:changed', { incidentId: String(incident._id) });
  }
  return result;
}

async function findOffers(incident) {
  const now = new Date();
  const activeOffers = await DispatchOffer.exists({
    emergencyId: incident._id, status: 'PENDING', expiresAt: { $gt: now },
  });
  if (activeOffers) return;

  if (now.getTime() - new Date(incident.createdAt).getTime() >= MAX_WAIT_MS) {
    await incidentState(incident, 'UNFULFILLED', 'UNFULFILLED');
    return;
  }

  // Once the previous offer round ends, allow searching again.
  if (incident.state === 'OFFERED') {
    const changed = await Emergency.findOneAndUpdate({
      _id: incident._id, state: 'OFFERED', assignmentId: null,
    }, { $set: { state: 'SEARCHING', activeOfferId: null }, $inc: { revision: 1 } }, { new: true });
    if (!changed) return;
    incident = changed;
  }

  const candidates = await nearbyDrivers(incident, now);
  if (!candidates.length) {
    if (incident.state === 'CREATED') await incidentState(incident, 'SEARCHING', 'SEARCHING');
    return;
  }

  const expiresAt = new Date(now.getTime() + Math.max(15_000, config.offerMs));
  // Fare calculation is best-effort: dispatch must never be blocked by missing pricing,
  // hospital data, or an unavailable routing service.
  const pricedCandidates = await Promise.all(candidates.map(async candidate => {
    let fareQuote = null;
    try {
      fareQuote = await buildFareQuoteSnapshot({
        emergency: incident,
        ambulanceType: candidate.driver.ambulanceId?.type,
        reporterId: incident.reporterId,
        driverId: candidate.driver._id,
        providerId: candidate.driver.providerId?._id || candidate.driver.providerId,
        ambulanceId: candidate.driver.ambulanceId?._id || candidate.driver.ambulanceId,
        destination: incident.preferredHospital ? {
          ...incident.preferredHospital,
          destinationType: 'SELECTED_HOSPITAL',
          hospitalId: incident.preferredHospitalId,
        } : null,
      });
    } catch (error) {
      console.warn('Fare estimate unavailable for dispatch offer:', error.message);
    }
    return { ...candidate, fareQuote };
  }));

  let offers = [];
  let prepared = [];
  // Atomic state transition means multiple workers cannot open the same round.
  await mongoose.connection.transaction(async session => {
    const changed = await Emergency.findOneAndUpdate({
      _id: incident._id, state: { $in: ['CREATED', 'SEARCHING'] }, assignmentId: null,
    }, {
      $set: { state: 'OFFERED', currentSearchRadiusMeters: Math.min(100_000, Math.max(...config.radii.filter(r => Number.isFinite(r) && r > 0), 60_000)) },
      $inc: { revision: 1 },
    }, { session, new: true });
    check(changed, 409, 'Incident is already being offered');

    prepared = pricedCandidates.map(({ driver, meters, fareQuote }, rank) => {
      const offerId = new mongoose.Types.ObjectId();
      const fareQuoteId = fareQuote ? new mongoose.Types.ObjectId() : null;
      return {
        offer: {
          _id: offerId,
          emergencyId: incident._id,
          driverId: driver._id,
          rank: rank + 1,
          estimatedDistanceMeters: meters,
          etaSource: 'straight_line',
          offeredAt: now,
          expiresAt,
          status: 'PENDING',
        },
        quote: fareQuote ? {
          ...fareQuote,
          _id: fareQuoteId,
          dispatchOfferId: offerId,
          quoteStatus: 'OFFERED',
          expiresAt,
        } : null,
      };
    });

    offers = await DispatchOffer.create(prepared.map(item => item.offer), { session });
    await IncidentEvent.create([{
      emergencyId: incident._id, eventType: 'OFFERED',
      metadata: { notifiedDriverCount: offers.length, fareQuoteCount: prepared.filter(item => item.quote).length },
    }], { session });
  });

  // Persist optional fare quotes after the dispatch transaction. If pricing storage
  // fails, the emergency offers remain valid and dispatch continues without a quote.
  const quoteDocs = prepared.map(item => item.quote).filter(Boolean);
  if (quoteDocs.length) {
    try {
      await FareQuote.create(quoteDocs);
      await DispatchOffer.bulkWrite(quoteDocs.map(quote => ({
        updateOne: {
          filter: { _id: quote.dispatchOfferId },
          update: { $set: { fareQuoteId: quote._id } },
        },
      })));
    } catch (error) {
      console.warn('Fare quotes could not be saved; dispatch offers remain active:', error.message);
      const affectedOfferIds = quoteDocs.map(quote => quote.dispatchOfferId);
      await DispatchOffer.updateMany(
        { _id: { $in: affectedOfferIds } },
        { $unset: { fareQuoteId: 1 } },
      ).catch(() => {});
      await FareQuote.deleteMany({ dispatchOfferId: { $in: affectedOfferIds } }).catch(() => {});
    }
  }

  notifyUser(incident.reporterId, 'incident:changed', { incidentId: String(incident._id) });
  offers.forEach((offer, i) => notifyUser(candidates[i].driver.userId,
    'dispatch:changed', { offerId: String(offer._id) }));
}

async function expireOffers() {
  const now = new Date();
  const expired = await DispatchOffer.find({ status: 'PENDING', expiresAt: { $lte: now } })
    .select('_id driverId').lean();
  if (!expired.length) return;
  const expiredIds = expired.map(o => o._id);
  await DispatchOffer.updateMany({
    _id: { $in: expiredIds }, status: 'PENDING',
  }, { $set: { status: 'EXPIRED', respondedAt: now } });
  await FareQuote.updateMany({
    dispatchOfferId: { $in: expiredIds }, quoteStatus: 'OFFERED',
  }, { $set: { quoteStatus: 'EXPIRED' } });
  const driverIds = [...new Set(expired.map(o => String(o.driverId)))];
  const drivers = await Driver.find({ _id: { $in: driverIds } }).select('userId').lean();
  drivers.forEach(d => notifyUser(d.userId, 'dispatch:changed'));
}

export async function runDispatchCycle() {
  if (running || mongoose.connection.readyState !== 1) return;
  running = true;
  try {
    await expireOffers();
    const incidents = await Emergency.find({
      state: { $in: ['CREATED', 'SEARCHING', 'OFFERED'] }, assignmentId: null,
    }).sort({ createdAt: 1 }).limit(100).lean();
    for (const incident of incidents) {
      try { await findOffers(incident); }
      catch (error) { console.warn('Dispatch incident:', String(incident._id), error.message); }
    }
  } catch (error) {
    console.error('Dispatch cycle error:', error.message);
  } finally {
    running = false;
  }
}

export function queueDispatch() {
  if (queued) return;
  queued = setTimeout(() => {
    queued = undefined;
    void runDispatchCycle();
  }, 250);
}

export function startDispatchWorker() {
  if (timer) return;
  queueDispatch();
  timer = setInterval(() => void runDispatchCycle(), INTERVAL_MS);
  timer.unref?.();
}

export function stopDispatchWorker() {
  if (queued) clearTimeout(queued);
  clearInterval(timer);
  queued = undefined;
  timer = undefined;
}
