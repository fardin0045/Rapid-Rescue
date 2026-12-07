import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { startRealtime } from './sockets/realtime.js';
import { startDispatchWorker, stopDispatchWorker } from './services/dispatchService.js';
import { expireStaleOnlinePayments } from './services/paymentService.js';

import { createApp } from './app.js';
import { config } from './config/env.js';
import { initModels } from './models/index.js';

// Start the RapidRescue backend.
async function startServer() {
  try {
    console.log('Starting RapidRescue backend...');

    // Require Atlas configuration for this rebuild.
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error('MONGODB_URI is missing from the root .env file');
    }

    // Your previously working Cloudflare DNS configuration.
    if (mongoURI.startsWith('mongodb+srv://')) {
      dns.setServers(['1.1.1.1', '1.0.0.1']);
    }

    console.log('Connecting to MongoDB Atlas...');

    // Establish database connection.
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 15000,
    });

    console.log(`MongoDB connected: ${mongoose.connection.name}`);

    // Initialize database models and indexes.
    await initModels();

    // Create Express application.
    const app = createApp();

    // Start HTTP server.
    const server = createServer(app);
    startRealtime(server);
    const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
    server.listen(config.port, host, () => {
      console.log('====================================');
      console.log('RapidRescue Backend Running');
      console.log(`Listening on ${host}:${config.port}`);
      console.log('Database: MongoDB Atlas');
      console.log('Mode: Development');
      console.log('====================================');
    });

    startDispatchWorker();
    const paymentMaintenance = setInterval(() => {
      void expireStaleOnlinePayments().catch(error => console.warn('Payment maintenance:', error.message));
    }, 60_000);
    paymentMaintenance.unref?.();
    server.on('close', () => { stopDispatchWorker(); clearInterval(paymentMaintenance); });

    server.on('error', (error) => {
      console.error('HTTP server error:', error.message);
      process.exitCode = 1;
    });

    // Monitor database connection.
    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB connection lost');
    });

    mongoose.connection.on('error', (error) => {
      console.error('MongoDB error:', error.message);
    });
  } catch (error) {
    console.error('Backend startup failed:', error.message);

    process.exitCode = 1;
  }
}

startServer();
