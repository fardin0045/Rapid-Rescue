import { haversineMeters } from './geoDistance.js';

// Use a contracted, reliable OSRM-compatible service for deployment.
// The public OSRM instance is for development/testing only and is not an emergency SLA.
const ROUTING_BASE_URL = (
  process.env.ROUTING_BASE_URL || 'https://router.project-osrm.org'
).replace(/\/$/, '');
const CACHE_MS = 25_000;
const MAX_CACHE = 350;
const cache = new Map();

export function validLocation(value) {
  return (
    !!value &&
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lng) &&
    value.lat >= 20.5 &&
    value.lat <= 26.7 &&
    value.lng >= 88 &&
    value.lng <= 92.7
  );
}

export function fallbackRoute(from, to) {
  return {
    source: 'straight-line',
    points: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    distanceMeters: Math.round(haversineMeters(from, to)),
    durationSeconds: null,
    calculatedAt: new Date().toISOString(),
    note: 'Road route unavailable. Line and distance are straight-line only; no arrival estimate.',
  };
}

function cacheKey(from, to) {
  return [from.lat, from.lng, to.lat, to.lng]
    .map((n) => n.toFixed(4))
    .join(':');
}

export async function roadRoute(from, to, { fetcher = fetch } = {}) {
  if (!validLocation(from) || !validLocation(to)) return null;
  const key = cacheKey(from, to);
  const stored = cache.get(key);
  if (stored && stored.expiresAt > Date.now()) return stored.route;
  const fallback = fallbackRoute(from, to);
  try {
    const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
    const url = `${ROUTING_BASE_URL}/route/v1/driving/${coords}?overview=simplified&geometries=geojson&steps=true`;
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(6500),
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Routing service returned an error');
    const data = await response.json();
    const best = data?.code === 'Ok' ? data.routes?.[0] : null;
    const coordsList = best?.geometry?.coordinates;
    if (
      !best ||
      !Array.isArray(coordsList) ||
      coordsList.length < 2 ||
      coordsList.length > 15000 ||
      !Number.isFinite(best.distance) ||
      !Number.isFinite(best.duration)
    ) {
      throw new Error('No usable driving route');
    }
    const step = Math.max(1, Math.ceil(coordsList.length / 400));
    const sampled = coordsList
      .filter(
        (_, index) => index % step === 0 || index === coordsList.length - 1,
      )
      .map((pair) => [pair[1], pair[0]])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (sampled.length < 2) throw new Error('Invalid route geometry');
    const route = {
      source: 'osrm-road',
      points: sampled,
      distanceMeters: Math.round(best.distance),
      durationSeconds: Math.ceil(best.duration),
      calculatedAt: new Date().toISOString(),
      steps: (best.legs || [])
        .flatMap((leg) => leg.steps || [])
        .slice(0, 30)
        .map((step) => ({
          name: String(step.name || '').slice(0, 120),
          type: String(step.maneuver?.type || 'continue').slice(0, 40),
          modifier: String(step.maneuver?.modifier || '').slice(0, 40),
          distanceMeters: Math.round(step.distance || 0),
        })),
      note: 'Road-based travel estimate without live traffic or ambulance priority. Not an arrival guarantee.',
    };
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, { route, expiresAt: Date.now() + CACHE_MS });
    return route;
  } catch {
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, { route: fallback, expiresAt: Date.now() + 10_000 });
    return fallback;
  }
}
