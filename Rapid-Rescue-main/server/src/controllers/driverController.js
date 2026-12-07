import mongoose from 'mongoose';
import {
  Driver, Assignment, DispatchOffer, Emergency, IncidentEvent, FareQuote,
} from '../models/index.js';
import { check, pointOf, nextState } from '../services/domain.js';
import { queueDispatch } from '../services/dispatchService.js';
import { notifyUser } from '../sockets/realtime.js';
import { customerFareQuote } from '../services/fareService.js';
import { createInvoiceForCompletedAssignment, invoiceView } from '../services/invoiceService.js';
import {
  driverGpsSchema, driverAvailabilitySchema, tripStatusSchema,
} from '../validation/driverSchemas.js';

const FRESH_MS = 90_000;
const MAX_ACCURACY_METERS = 200;

async function driverFor(userId, session = null) {
  const query = Driver.findOne({ userId })
    .populate('providerId', 'name status district contact')
    .populate('ambulanceId', 'vehicleCode type serviceStatus');
  const driver = await (session ? query.session(session) : query);
  check(driver, 404, 'Driver profile not found');
  return driver;
}

function approved(driver) {
  check(driver.approval === 'approved' && driver.providerId?.status === 'approved',
    403, 'Driver and provider approval are required');
}

function isFresh(driver, now = Date.now()) {
  return Boolean(driver.lastLocationAt && driver.lastHeartbeatAt &&
    now - new Date(driver.lastLocationAt).getTime() <= FRESH_MS &&
    now - new Date(driver.lastHeartbeatAt).getTime() <= FRESH_MS &&
    Number.isFinite(driver.locationAccuracyMeters) &&
    driver.locationAccuracyMeters <= MAX_ACCURACY_METERS && driver.location?.coordinates?.length === 2);
}

function readiness(driver) {
  return {
    approved: driver.approval === 'approved' && driver.providerId?.status === 'approved',
    ambulanceReady: driver.ambulanceId?.serviceStatus === 'ready',
    freshGps: isFresh(driver),
    noActiveTrip: !driver.activeAssignmentId,
  };
}

function driverView(driver) {
  return {
    _id: driver._id, name: driver.name, phone: driver.phone || '',
    licenseNumber: driver.licenseNumber || '', district: driver.district || '',
    approval: driver.approval, availability: driver.availability,
    provider: driver.providerId ? {
      name: driver.providerId.name, status: driver.providerId.status,
      district: driver.providerId.district || '',
      contact: driver.providerId.contact || '',
    } : null,
    ambulance: driver.ambulanceId ? {
      _id: driver.ambulanceId._id,
      vehicleCode: driver.ambulanceId.vehicleCode,
      type: driver.ambulanceId.type,
      serviceStatus: driver.ambulanceId.serviceStatus,
    } : null,
    location: driver.location?.coordinates ? {
      lat: driver.location.coordinates[1], lng: driver.location.coordinates[0],
      accuracyMeters: driver.locationAccuracyMeters ?? null,
      recordedAt: driver.lastLocationAt,
    } : null,
    lastHeartbeatAt: driver.lastHeartbeatAt || null,
    activeAssignmentId: driver.activeAssignmentId || null,
    readiness: readiness(driver),
  };
}

function assignmentView(a) {
  const location = a.emergencyId?.incidentLocation?.coordinates;
  return {
    _id: a._id, status: a.status, active: a.active,
    acceptedAt: a.acceptedAt, createdAt: a.createdAt,
    enRouteAt: a.enRouteAt, arrivedAt: a.arrivedAt,
    transportingAt: a.transportingAt, completedAt: a.completedAt,
    ambulance: a.ambulanceId ? { vehicleCode: a.ambulanceId.vehicleCode } : null,
    hospital: a.destinationHospital || null,
    fareQuote: customerFareQuote(a.fareQuoteId),
    invoice: invoiceView(a.invoiceId),
    emergency: a.emergencyId ? {
      _id: a.emergencyId._id,
      district: a.emergencyId.district || '',
      incidentType: a.emergencyId.incidentType,
      state: a.emergencyId.state,
      location: location ? { lat: location[1], lng: location[0] } : null,
    } : null,
  };
}

export async function getMyDriver(req, res, next) {
  try {
    const driver = await driverFor(req.user._id);
    res.json(driverView(driver));
  } catch (error) { next(error); }
}

export async function updateMyGps(req, res, next) {
  try {
    const data = driverGpsSchema.parse(req.body);
    const captured = new Date(data.locationTimestamp);
    const now = new Date();
    const age = now.getTime() - captured.getTime();
    check(age >= -5000 && age <= 15000, 422, 'GPS reading is too old');
    const driver = await driverFor(req.user._id);
    approved(driver);
    const result = await Driver.updateOne({
      _id: driver._id,
      $or: [{ lastLocationAt: { $lt: captured } },
        { lastLocationAt: { $exists: false } }, { lastLocationAt: null }],
    }, { $set: {
      location: pointOf(data), locationSource: 'device', simulated: false,
      locationAccuracyMeters: data.accuracyMeters,
      lastLocationAt: captured, lastLocationReceivedAt: now, lastHeartbeatAt: now,
    }});
    if (result.modifiedCount > 0) {
      const assignment = await Assignment.findOne({ driverId: driver._id, active: true })
        .select('emergencyId').lean();
      if (assignment) {
        const incident = await Emergency.findById(assignment.emergencyId)
          .select('reporterId').lean();
        if (incident) notifyUser(incident.reporterId, 'tracking:location', {
          incidentId: String(incident._id),
          location: { lat: data.lat, lng: data.lng, recordedAt: captured,
            accuracyMeters: data.accuracyMeters },
        });
      }
    }
    res.json({ ok: true, updated: result.modifiedCount > 0 });
  } catch (error) { next(error); }
}

export async function updateMyAvailability(req, res, next) {
  try {
    const input = driverAvailabilitySchema.parse(req.body);
    let id;
    await mongoose.connection.transaction(async (session) => {
      const driver = await driverFor(req.user._id, session);
      approved(driver);
      check(!driver.activeAssignmentId && driver.availability !== 'busy',
        409, 'You have an active trip. Complete it first');
      check(!await Assignment.exists({ driverId: driver._id, active: true }).session(session),
        409, 'You have an active trip. Complete it first');
      if (input.availability === 'available') {
        check(driver.ambulanceId?.serviceStatus === 'ready', 409,
          'Ask your provider to mark your ambulance Ready');
        check(isFresh(driver), 409,
          'A fresh, accurate GPS reading is required. Enable location and try again');
      }
      const updated = await Driver.findOneAndUpdate({
        _id: driver._id, approval: 'approved', availability: { $ne: 'busy' },
        activeAssignmentId: null,
      }, { $set: { availability: input.availability } }, { new: true, session });
      check(updated, 409, 'Driver availability changed. Refresh and try again');
      id = updated._id;
    });
    const driver = await driverFor(req.user._id);
    if (input.availability === 'available') queueDispatch();
    else {
      const pendingOffers = await DispatchOffer.find({ driverId: driver._id, status: 'PENDING' })
        .select('_id').lean();
      const pendingOfferIds = pendingOffers.map(offer => offer._id);
      await DispatchOffer.updateMany({ driverId: driver._id, status: 'PENDING' },
        { $set: { status: 'REVOKED', respondedAt: new Date() } });
      if (pendingOfferIds.length) await FareQuote.updateMany({
        dispatchOfferId: { $in: pendingOfferIds }, quoteStatus: 'OFFERED',
      }, { $set: { quoteStatus: 'REVOKED' } });
      queueDispatch();
    }
    notifyUser(driver.userId, 'dispatch:changed');
    res.json(driverView(driver));
  } catch (error) { next(error); }
}

export async function getMyAssignments(req, res, next) {
  try {
    const driver = await driverFor(req.user._id);
    approved(driver);
    const assignments = await Assignment.find({ driverId: driver._id })
      .sort({ createdAt: -1 }).limit(100)
      .populate('ambulanceId', 'vehicleCode')
      .populate('fareQuoteId')
      .populate('invoiceId')
      .populate('emergencyId', 'incidentType district state incidentLocation')
      .lean();
    res.json(assignments.map(assignmentView));
  } catch (error) { next(error); }
}

export async function getMyOffers(req, res, next) {
  try {
    const driver = await driverFor(req.user._id);
    approved(driver);
    const offers = await DispatchOffer.find({ driverId: driver._id,
      status: 'PENDING', expiresAt: { $gt: new Date() } })
      .sort({ offeredAt: -1 }).limit(10)
      .populate('emergencyId', 'district incidentType state incidentLocation preferredHospital')
      .populate('fareQuoteId')
      .lean();
    res.json(offers.map(o => ({
      _id: o._id, offeredAt: o.offeredAt, expiresAt: o.expiresAt,
      estimatedDistanceMeters: o.estimatedDistanceMeters ?? null,
      fareQuote: customerFareQuote(o.fareQuoteId),
      emergency: o.emergencyId ? {
        _id: o.emergencyId._id, district: o.emergencyId.district || '',
        incidentType: o.emergencyId.incidentType, state: o.emergencyId.state,
        preferredHospital: o.emergencyId.preferredHospital || null,
        location: o.emergencyId.incidentLocation?.coordinates ? {
          lng: o.emergencyId.incidentLocation.coordinates[0],
          lat: o.emergencyId.incidentLocation.coordinates[1],
        } : null,
      } : null,
    })));
  } catch (error) { next(error); }
}

export async function respondToOffer(req, res, next) {
  try {
    const { offerId, decision } = req.params;
    check(mongoose.isValidObjectId(offerId), 400, 'Invalid offer ID');
    check(['accept', 'decline'].includes(decision), 400, 'Unknown offer action');
    let assignmentId = null;
    let incidentId = null;
    let reporterId = null;
    let otherDriverIds = [];
    await mongoose.connection.transaction(async session => {
      const driver = await driverFor(req.user._id, session);
      approved(driver);
      const now = new Date();
      const offer = await DispatchOffer.findOne({
        _id: offerId, driverId: driver._id, status: 'PENDING', expiresAt: { $gt: now },
      }).session(session);
      check(offer, 409, 'Offer expired or no longer available');
      incidentId = offer.emergencyId;
      if (decision === 'decline') {
        offer.status = 'DECLINED';
        offer.respondedAt = now;
        await offer.save({ session });
        if (offer.fareQuoteId) await FareQuote.updateOne(
          { _id: offer.fareQuoteId, quoteStatus: 'OFFERED' },
          { $set: { quoteStatus: 'DECLINED' } },
          { session },
        );
        return;
      }
      check(driver.availability === 'available' && isFresh(driver) &&
        driver.ambulanceId?.serviceStatus === 'ready' && !driver.activeAssignmentId,
        409, 'Go online with a ready ambulance and fresh GPS first');
      check(!await Assignment.exists({ driverId: driver._id, active: true }).session(session),
        409, 'You already have an active trip');

      // Every driver in a broadcast round may accept, but only one wins.
      const emergency = await Emergency.findOneAndUpdate({
        _id: offer.emergencyId, state: 'OFFERED', assignmentId: null,
      }, {
        $set: { state: 'ASSIGNED', assignedDriverId: driver._id },
        $inc: { revision: 1 },
      }, { new: true, session });
      check(emergency, 409, 'This request was already accepted or changed');
      reporterId = emergency.reporterId;
      const [assignment] = await Assignment.create([{
        emergencyId: emergency._id, driverId: driver._id,
        ambulanceId: driver.ambulanceId._id, providerId: driver.providerId._id,
        fareQuoteId: offer.fareQuoteId || undefined,
        selectedHospitalId: emergency.preferredHospitalId || undefined,
        destinationHospital: emergency.preferredHospital || undefined,
        status: 'ASSIGNED', active: true, acceptedAt: now,
      }], { session });
      assignmentId = assignment._id;
      if (offer.fareQuoteId) await FareQuote.updateOne(
        { _id: offer.fareQuoteId, quoteStatus: 'OFFERED' },
        { $set: { quoteStatus: 'ACCEPTED', assignmentId: assignment._id } },
        { session },
      );
      const claimed = await Driver.findOneAndUpdate({
        _id: driver._id, availability: 'available', activeAssignmentId: null,
      }, { $set: { availability: 'busy', activeAssignmentId: assignment._id } },
      { new: true, session });
      check(claimed, 409, 'Driver is no longer available');
      await Emergency.updateOne({ _id: emergency._id },
        { $set: { assignmentId: assignment._id } }, { session });
      offer.status = 'ACCEPTED';
      offer.respondedAt = now;
      await offer.save({ session });
      const pendingOthers = await DispatchOffer.find({
        emergencyId: emergency._id, _id: { $ne: offer._id }, status: 'PENDING',
      }).select('driverId').session(session);
      otherDriverIds = pendingOthers.map(item => item.driverId);
      const revokedOffers = await DispatchOffer.find({ emergencyId: emergency._id,
        _id: { $ne: offer._id }, status: 'PENDING' }).select('_id').session(session);
      const revokedOfferIds = revokedOffers.map(item => item._id);
      await DispatchOffer.updateMany({ emergencyId: emergency._id,
        _id: { $ne: offer._id }, status: 'PENDING' },
      { $set: { status: 'REVOKED', respondedAt: now } }, { session });
      if (revokedOfferIds.length) await FareQuote.updateMany({
        dispatchOfferId: { $in: revokedOfferIds }, quoteStatus: 'OFFERED',
      }, { $set: { quoteStatus: 'REVOKED' } }, { session });
      await IncidentEvent.create([{
        emergencyId: emergency._id, actorId: req.user._id,
        eventType: 'ASSIGNED', metadata: { driverId: driver._id.toString() },
      }], { session });
    });
    if (reporterId) notifyUser(reporterId, 'incident:changed', { incidentId: String(incidentId) });
    if (otherDriverIds.length) {
      const others = await Driver.find({ _id: { $in: otherDriverIds } }).select('userId').lean();
      others.forEach(d => notifyUser(d.userId, 'dispatch:changed'));
    }
    notifyUser(req.user._id, 'dispatch:changed');
    queueDispatch();
    res.json({ ok: true, decision, assignmentId });
  } catch (error) { next(error); }
}

export async function advanceAssignment(req, res, next) {
  try {
    check(mongoose.isValidObjectId(req.params.assignmentId), 400, 'Invalid assignment ID');
    const { status } = tripStatusSchema.parse(req.body);
    let generatedInvoiceId = null;
    await mongoose.connection.transaction(async (session) => {
      const driver = await driverFor(req.user._id, session);
      approved(driver);
      const assignment = await Assignment.findOne({
        _id: req.params.assignmentId, driverId: driver._id, active: true,
      }).session(session);
      check(assignment, 404, 'Active assignment not found');
      check(nextState[assignment.status] === status, 409,
        'Complete the trip steps in order');
      const now = new Date();
      if (status === 'TRANSPORTING') {
        check(assignment.destinationHospital?.name &&
          Number.isFinite(assignment.destinationHospital?.lat) &&
          Number.isFinite(assignment.destinationHospital?.lng), 409,
          'Choose a destination hospital before starting transport');
      }
      const previousStatus = assignment.status;
      assignment.status = status;
      if (status === 'EN_ROUTE') assignment.enRouteAt = now;
      if (status === 'ARRIVED') assignment.arrivedAt = now;
      if (status === 'TRANSPORTING') assignment.transportingAt = now;
      if (status === 'COMPLETED') {
        assignment.completedAt = now;
        assignment.active = false;
      }
      await assignment.save({ session });
      if (status === 'COMPLETED') {
        const invoice = await createInvoiceForCompletedAssignment(assignment, session);
        assignment.invoiceId = invoice._id;
        await assignment.save({ session });
        generatedInvoiceId = invoice._id;
        await IncidentEvent.create([{
          emergencyId: assignment.emergencyId, actorId: req.user._id,
          eventType: invoice.invoiceStatus === 'ISSUED' ? 'INVOICE_ISSUED' : 'INVOICE_REVIEW_REQUIRED',
          metadata: { invoiceId: String(invoice._id), invoiceNumber: invoice.invoiceNumber },
        }], { session });
      }
      const incident = await Emergency.findOneAndUpdate({
        _id: assignment.emergencyId, state: previousStatus,
      }, { $set: { state: status }, $inc: { revision: 1 } },
      { new: true, session });
      check(incident, 409, 'Incident status has changed');
      if (status === 'COMPLETED') {
        await Driver.updateOne({ _id: driver._id, activeAssignmentId: assignment._id },
          { $set: { availability: 'offline' }, $unset: { activeAssignmentId: '' } },
          { session });
      }
      await IncidentEvent.create([{
        emergencyId: assignment.emergencyId, actorId: req.user._id,
        eventType: status,
      }], { session });
    });
    const assignment = await Assignment.findById(req.params.assignmentId).select('emergencyId').lean();
    if (assignment) {
      const incident = await Emergency.findById(assignment.emergencyId).select('reporterId').lean();
      if (incident) notifyUser(incident.reporterId, 'incident:changed', { incidentId: String(incident._id) });
    }
    notifyUser(req.user._id, 'dispatch:changed');
    queueDispatch();
    res.json({ ok: true, status, invoiceId: generatedInvoiceId });
  } catch (error) { next(error); }
}
