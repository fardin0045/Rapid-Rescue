import test from 'node:test';
import assert from 'node:assert/strict';
import { roadRoute, validLocation, fallbackRoute } from '../services/roadRouting.js';

const a = { lat: 23.8103, lng: 90.4125 };
const b = { lat: 23.8143, lng: 90.4205 };

test('validates Bangladesh coordinates before routing', async () => {
  assert.equal(validLocation(a), true);
  assert.equal(validLocation({ lat: NaN, lng: 90 }), false);
  assert.equal(await roadRoute({ lat: 100, lng: 90 }, b), null);
});

test('a failed routing service never produces a fake ETA', async () => {
  const result = await roadRoute(a, b, { fetcher: async () => { throw Error('unavailable'); } });
  assert.equal(result.source, 'straight-line');
  assert.equal(result.durationSeconds, null);
  assert.ok(result.distanceMeters > 0);
  assert.equal(result.points.length, 2);
});

test('OSRM GeoJSON longitude/latitude is converted to Leaflet latitude/longitude', async () => {
  const from = { lat: 24.0021, lng: 90.0011 };
  const to = { lat: 24.0099, lng: 90.0099 };
  const result = await roadRoute(from, to, { fetcher: async url => {
    assert.ok(url.includes('/route/v1/driving/90.0011,24.0021;90.0099,24.0099'));
    return { ok: true, async json() { return {
      code: 'Ok', routes: [{ distance: 1800, duration: 270,
        geometry: { coordinates: [[90.0011,24.0021],[90.005,24.005],[90.0099,24.0099]] } }],
    }; } };
  } });
  assert.equal(result.source, 'osrm-road');
  assert.equal(result.durationSeconds, 270);
  assert.equal(result.distanceMeters, 1800);
  assert.deepEqual(result.points[0], [24.0021, 90.0011]);
});
