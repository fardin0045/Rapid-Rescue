import { z } from 'zod';

export const coordinate = z.object({
  lat: z.number().finite().min(20.5).max(26.7),
  lng: z.number().finite().min(88).max(92.7),
});

export const pointOf = ({ lat, lng }) => ({
  type: 'Point',
  coordinates: [lng, lat],
});

export const latLng = (p) => ({
  lat: p.coordinates[1],
  lng: p.coordinates[0],
});

export function distance(a, b) {
  const r = Math.PI / 180;

  const dlat = (b.lat - a.lat) * r,
    dlng = (b.lng - a.lng) * r;

  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dlng / 2) ** 2;

  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function eligible(d, p, v, u, now, freshness) {
  return !!(
    d &&
    p &&
    v &&
    u?.active &&
    d.approval === 'approved' &&
    p.status === 'approved' &&
    v.serviceStatus === 'ready' &&
    d.availability === 'available' &&
    !d.activeAssignmentId &&
    now - new Date(d.lastLocationAt) < freshness &&
    now - new Date(d.lastHeartbeatAt) < freshness
  );
}

export const nextState = {
  ASSIGNED: 'EN_ROUTE',
  EN_ROUTE: 'ARRIVED',
  ARRIVED: 'TRANSPORTING',
  TRANSPORTING: 'COMPLETED',
};

export const cancellable = ['CREATED', 'SEARCHING', 'OFFERED', 'ASSIGNED'];

export const terminal = ['COMPLETED', 'CANCELLED', 'UNFULFILLED'];

export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const check = (condition, status, message) => {
  if (!condition) {
    throw new AppError(status, message);
  }
};
