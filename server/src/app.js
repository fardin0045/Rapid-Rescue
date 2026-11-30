import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';

import { config } from './config/env.js';
import { originGuard } from './middleware/originGuard.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import emergencyRoutes from './routes/emergencyRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import driverRoutes from './routes/driverRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.origin, credentials: true }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use('/api', originGuard);

  app.get('/api/health', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'database-unavailable',
      database: connected ? 'connected' : 'disconnected',
      service: "RapidRescue",
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', locationRoutes);
  app.use('/api/emergencies', emergencyRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/drivers', driverRoutes);
  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
