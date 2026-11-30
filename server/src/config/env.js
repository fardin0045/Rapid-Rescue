export const config = {
  routeTimeoutMs: Number(process.env.ROUTE_TIMEOUT_MS || 12000),

  trackingStaleMs: Number(process.env.TRACKING_STALE_SECONDS || 15) * 1000,

  gpsMinIntervalMs: Number(process.env.GPS_MIN_INTERVAL_MS || 3000),

  gpsMaxAccuracy: Number(process.env.GPS_MAX_ACCURACY_METERS || 100),

  gpsMaxSpeed: Number(process.env.GPS_MAX_SPEED_MPS || 55),

  rerouteAfterMs: Number(process.env.REROUTE_INTERVAL_SECONDS || 30) * 1000,

  port: Number(process.env.PORT || 4000),

  origin: process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173',

  mongo:
    process.env.MONGODB_URI ||
    'mongodb://127.0.0.1:27017/rapidrescue?replicaSet=rs0',


  offerMs: Number(process.env.OFFER_SECONDS || 30) * 1000,

  freshnessMs: Number(process.env.FRESHNESS_SECONDS || 90) * 1000,

  radii: (process.env.SEARCH_RADII || '5000,15000,30000,60000')
    .split(',')
    .map(Number),

};

