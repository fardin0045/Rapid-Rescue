import crypto from 'node:crypto';
import { Session, User, Driver } from '../models/index.js';
import { check } from '../services/domain.js';

export const hash = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

export async function identify(token) {
  if (!token) return null;

  const s = await Session.findOne({
    tokenHash: hash(token),
    expiresAt: { $gt: new Date() },
  });

  if (!s) return null;

  const user = await User.findOne({
    _id: s.userId,
    active: true,
  });

  if (!user) return null;

  // Approval remains enforced even for already-issued driver sessions.
  if (user.role === 'driver') {
    const driver = await Driver.findOne({ userId: user._id })
      .populate('providerId', 'status');
    if (
      driver?.approval !== 'approved' ||
      driver.providerId?.status !== 'approved'
    ) return null;
  }

  return user;
}

export async function auth(req, res, next) {
  try {
    req.user = await identify(req.cookies.rr_session);

    check(req.user, 401, 'Please sign in to continue');

    next();
  } catch (e) {
    next(e);
  }
}

export const roles =
  (...allowed) =>
  (req, res, next) => {
    try {
      check(
        allowed.includes(req.user.role),
        403,
        'This role cannot perform that action',
      );

      next();
    } catch (e) {
      next(e);
    }
  };

export async function loginSession(user, res) {
  const token = crypto.randomBytes(32).toString('hex');

  await Session.create({
    tokenHash: hash(token),
    userId: user._id,
    expiresAt: new Date(Date.now() + 8 * 3600000),
  });

  res.cookie('rr_session', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 3600000,
  });

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}
