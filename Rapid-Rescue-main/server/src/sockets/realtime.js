import { Server } from 'socket.io';
import { identify } from '../middleware/auth.js';
import { config } from '../config/env.js';

let io;

// Connections use the same HttpOnly session cookie as Express.
// Clients never choose which user's events they can receive.
export function startRealtime(httpServer) {
  io = new Server(httpServer, {
    path: '/socket.io',
    cors: { origin: config.origin, credentials: true },
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      callback(null, !origin || origin === config.origin);
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = socket.request.headers.cookie || '';
      const raw = cookies.split(';').map(p => p.trim())
        .find(p => p.startsWith('rr_session='));
      const token = raw ? decodeURIComponent(raw.slice('rr_session='.length)) : '';
      const user = await identify(token);
      if (!user) return next(new Error('Sign in to receive updates'));
      socket.user = user;
      socket.sessionToken = token;
      next();
    } catch (error) {
      next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', socket => {
    socket.join(`user:${socket.user._id.toString()}`);
    // Revalidate open sockets so a revoked/expired session cannot keep
    // receiving sensitive driver location updates indefinitely.
    const checkSession = setInterval(async () => {
      try {
        const current = await identify(socket.sessionToken);
        if (!current || String(current._id) !== String(socket.user._id)) socket.disconnect(true);
      } catch { socket.disconnect(true); }
    }, 30_000);
    checkSession.unref?.();
    socket.on('disconnect', () => clearInterval(checkSession));
  });
  return io;
}

export function notifyUser(userId, event, payload = {}) {
  if (io && userId) io.to(`user:${userId.toString()}`).emit(event, payload);
}
