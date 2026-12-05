import {
  Emergency, IncidentEvent, Assignment, Driver, Provider, Ambulance, DispatchOffer, Invoice,
} from '../models/index.js';
import { check } from './domain.js';
import { customerFareQuote } from './fareService.js';
import { invoiceView } from './invoiceService.js';

function estimateRange(quotes) {
  const amounts = quotes
    .map(quote => Number(quote?.estimatedTotalPaisa))
    .filter(amount => Number.isSafeInteger(amount) && amount >= 0);
  if (!amounts.length) return null;
  return {
    currency: 'BDT',
    minPaisa: Math.min(...amounts),
    maxPaisa: Math.max(...amounts),
    quoteCount: amounts.length,
  };
}

export async function incidentSnapshot(user, incidentId) {
  const incident = await Emergency.findOne({
    _id: incidentId,
    reporterId: user._id,
  }).lean();
  check(incident, 404, 'Incident not found');

  const events = await IncidentEvent.find({ emergencyId: incident._id })
    .sort({ createdAt: 1 }).lean();
  const assignment = incident.assignmentId
    ? await Assignment.findById(incident.assignmentId).populate('fareQuoteId').populate('invoiceId').lean()
    : null;

  if (!assignment) {
    const activeOffers = await DispatchOffer.find({
      emergencyId: incident._id,
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    }).populate('fareQuoteId').select('fareQuoteId').lean();
    const quotes = activeOffers.map(offer => offer.fareQuoteId).filter(Boolean);
    return {
      ...incident,
      events,
      driver: null,
      provider: null,
      vehicle: null,
      driverLocation: null,
      hospital: null,
      assignmentStatus: null,
      fareQuote: null,
      fareEstimateRange: estimateRange(quotes),
    };
  }

  const [driver, provider, vehicle] = await Promise.all([
    Driver.findById(assignment.driverId)
      .select('name approval location lastLocationAt locationAccuracyMeters').lean(),
    Provider.findById(assignment.providerId).select('name district').lean(),
    Ambulance.findById(assignment.ambulanceId).select('vehicleCode type').lean(),
  ]);
  const fresh = assignment.active && !['COMPLETED', 'CANCELLED', 'UNFULFILLED'].includes(incident.state) && driver?.lastLocationAt &&
    Date.now() - new Date(driver.lastLocationAt).getTime() <= 90_000 &&
    driver.location?.coordinates?.length === 2;

  return {
    ...incident,
    events,
    hospital: assignment.destinationHospital || null,
    assignmentStatus: assignment.status,
    fareQuote: customerFareQuote(assignment.fareQuoteId),
    invoice: invoiceView(assignment.invoiceId || await Invoice.findOne({ assignmentId: assignment._id }).lean()),
    fareEstimateRange: null,
    driver: driver ? { _id: driver._id, name: driver.name, approval: driver.approval } : null,
    provider: provider ? { name: provider.name, district: provider.district } : null,
    vehicle: vehicle ? { vehicleCode: vehicle.vehicleCode, type: vehicle.type } : null,
    driverLocation: fresh ? {
      lng: driver.location.coordinates[0],
      lat: driver.location.coordinates[1],
      recordedAt: driver.lastLocationAt,
      accuracyMeters: driver.locationAccuracyMeters,
    } : null,
  };
}
