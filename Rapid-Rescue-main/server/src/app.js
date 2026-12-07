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
import adminRoutes from './routes/adminRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import sslCommerzRoutes from './routes/sslCommerzRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.origin, credentials: true }));
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));
  app.use(cookieParser());

  // Gateway callbacks are public but independently validated with SSLCommerz.
  // Mount them before the browser-origin guard because the gateway is cross-origin.
  app.use('/api/payments/sslcommerz', sslCommerzRoutes);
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
  app.use('/api/admin', adminRoutes);
  app.use('/api', paymentRoutes);
  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
