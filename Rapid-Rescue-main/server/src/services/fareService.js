import { Hospital, PlatformFarePolicy } from '../models/index.js';
import { latLng } from './domain.js';
import { roadRoute } from './roadRouting.js';
import { calculateFareAmounts } from './fareMath.js';

const MAX_HOSPITAL_DISTANCE_METERS = 80_000;

function idOf(value) {
  return value?._id || value || null;
}

async function activePolicy(ambulanceType) {
  if (!['basic', 'advanced'].includes(ambulanceType)) return null;
  return PlatformFarePolicy.findOne({
    ambulanceType,
    active: true,
    effectiveFrom: { $lte: new Date() },
    $or: [
      { effectiveTo: null },
      { effectiveTo: { $exists: false } },
      { effectiveTo: { $gt: new Date() } },
    ],
  })
    .sort({ effectiveFrom: -1, version: -1 })
    .lean();
}

async function nearestHospital(incidentLocation) {
  if (
    !incidentLocation?.coordinates ||
    incidentLocation.coordinates.length !== 2
  )
    return null;
  return Hospital.findOne({
    location: {
      $near: {
        $geometry: incidentLocation,
        $maxDistance: MAX_HOSPITAL_DISTANCE_METERS,
      },
    },
    name: { $type: 'string', $ne: '' },
  })
    .select('name address location verificationState')
    .lean();
}

function normalizeDestination(destination, incidentLocation) {
  if (destination?.lat != null && destination?.lng != null) {
    const lat = Number(destination.lat);
    const lng = Number(destination.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 20.5 ||
      lat > 26.7 ||
      lng < 88 ||
      lng > 92.7
    )
      return null;
    const destinationType =
      destination.destinationType ||
      (destination.source === 'driver_entered'
        ? 'MANUAL_HOSPITAL'
        : 'SELECTED_HOSPITAL');
    return {
      destinationType,
      destinationHospitalId: destination.hospitalId || destination._id || null,
      destinationName: String(destination.name || 'Selected hospital').slice(
        0,
        160,
      ),
      destinationAddress: String(destination.address || '').slice(0, 240),
      destinationLocation: { type: 'Point', coordinates: [lng, lat] },
      lat,
      lng,
    };
  }

  if (!incidentLocation) return null;
  return null;
}

/**
 * Build a server-side estimated fare snapshot for a driver/ambulance offer.
 * Pricing is platform-controlled and stored as BDT Taka amounts (two decimal places).
 * If no hospital is supplied, the nearest listed hospital is used as an estimate only.
 */
export async function buildFareQuoteSnapshot({
  emergency,
  ambulanceType,
  reporterId,
  driverId,
  providerId,
  ambulanceId,
  destination = null,
  quoteReason = 'DISPATCH',
}) {
  if (
    !emergency?.incidentLocation?.coordinates ||
    emergency.incidentLocation.coordinates.length !== 2
  ) {
    return null;
  }

  const policy = await activePolicy(ambulanceType);
  if (!policy) return null;

  let resolved = normalizeDestination(destination, emergency.incidentLocation);
  if (!resolved) {
    const hospital = await nearestHospital(emergency.incidentLocation);
    if (
      !hospital?.location?.coordinates ||
      hospital.location.coordinates.length !== 2
    )
      return null;
    resolved = {
      destinationType: 'NEAREST_HOSPITAL',
      destinationHospitalId: hospital._id,
      destinationName: String(hospital.name || 'Nearest listed hospital').slice(
        0,
        160,
      ),
      destinationAddress: String(hospital.address || '').slice(0, 240),
      destinationLocation: hospital.location,
      lat: hospital.location.coordinates[1],
      lng: hospital.location.coordinates[0],
    };
  }

  const origin = latLng(emergency.incidentLocation);
  const route = await roadRoute(origin, {
    lat: resolved.lat,
    lng: resolved.lng,
  });
  if (!route || !Number.isFinite(route.distanceMeters)) return null;

  const distanceMeters = Math.max(0, Math.round(route.distanceMeters));
  // Any partial kilometre is charged as one billable kilometre.
  const amounts = calculateFareAmounts({
    distanceMeters,
    baseFareTaka: policy.baseFareTaka,
    perKmTaka: policy.perKmTaka,
    minimumFareTaka: policy.minimumFareTaka,
    commissionRateBps: policy.commissionRateBps,
  });
  const distanceSource =
    route.source === 'osrm-road' ? 'road_route' : 'straight_line';
  const quoteNote =
    distanceSource === 'road_route'
      ? `Estimated from the patient location to ${resolved.destinationName} using a road route. Hospital acceptance is not verified. Any configured waiting charge is calculated after the driver arrives; tolls and taxes are excluded.`
      : `Approximate estimate to ${resolved.destinationName}. Road routing was unavailable, so straight-line distance was used. Hospital acceptance is not verified. The final fare may change after the trip distance and destination are confirmed.`;

  return {
    emergencyId: idOf(emergency),
    reporterId: idOf(reporterId || emergency.reporterId),
    driverId: idOf(driverId),
    providerId: idOf(providerId),
    ambulanceId: idOf(ambulanceId),
    policyId: policy._id,
    ambulanceType,
    currency: policy.currency || 'BDT',
    quoteReason,
    destinationType: resolved.destinationType,
    destinationHospitalId: resolved.destinationHospitalId || undefined,
    destinationName: resolved.destinationName,
    destinationAddress: resolved.destinationAddress,
    destinationLocation: resolved.destinationLocation,
    distanceMeters,
    billableKilometers: amounts.billableKilometers,
    distanceSource,
    baseFareTaka: policy.baseFareTaka,
    perKmTaka: policy.perKmTaka,
    waitingPerMinuteTaka: policy.waitingPerMinuteTaka || 0,
    distanceChargeTaka: amounts.distanceChargeTaka,
    minimumFareTaka: policy.minimumFareTaka,
    estimatedTotalTaka: amounts.estimatedTotalTaka,
    commissionRateBps: policy.commissionRateBps,
    estimatedCommissionTaka: amounts.estimatedCommissionTaka,
    estimatedProviderNetTaka: amounts.estimatedProviderNetTaka,
    minimumFareApplied: amounts.minimumFareApplied,
    quoteNote,
    quotedAt: new Date(),
  };
}

export function customerFareQuote(quote) {
  if (!quote) return null;
  return {
    _id: quote._id,
    currency: quote.currency || 'BDT',
    ambulanceType: quote.ambulanceType,
    destinationType: quote.destinationType,
    destinationName: quote.destinationName,
    destinationAddress: quote.destinationAddress || '',
    distanceMeters: quote.distanceMeters,
    billableKilometers: quote.billableKilometers,
    distanceSource: quote.distanceSource,
    baseFareTaka: quote.baseFareTaka,
    distanceChargeTaka: quote.distanceChargeTaka,
    minimumFareTaka: quote.minimumFareTaka,
    estimatedTotalTaka: quote.estimatedTotalTaka,
    minimumFareApplied: Boolean(quote.minimumFareApplied),
    quoteNote: quote.quoteNote || '',
    quotedAt: quote.quotedAt || quote.createdAt,
  };
}

export function providerFareQuote(quote) {
  const customerView = customerFareQuote(quote);
  if (!customerView) return null;
  return {
    ...customerView,
    commissionRateBps: quote.commissionRateBps,
    estimatedCommissionTaka: quote.estimatedCommissionTaka,
    estimatedProviderNetTaka: quote.estimatedProviderNetTaka,
  };
}
