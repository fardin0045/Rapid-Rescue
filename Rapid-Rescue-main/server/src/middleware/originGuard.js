import { config } from '../config/env.js';

export function originGuard(req, res, next) {
  const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!safe && req.headers.origin && req.headers.origin !== config.origin) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  next();
}
