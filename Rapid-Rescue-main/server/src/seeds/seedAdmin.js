import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

const mongoURI = process.env.MONGODB_URI;
const name = String(process.env.ADMIN_NAME || 'RapidRescue Administrator').trim();
const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
if (!mongoURI) throw new Error('MONGODB_URI is required in the root .env');
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === 'admin@example.com') throw new Error('Set a unique, real ADMIN_EMAIL in the root .env (do not use the example address)');
if (password.length < 12 || password.includes('CHANGE_THIS')) throw new Error('Set a unique ADMIN_PASSWORD of at least 12 characters in the root .env');
if (mongoURI.startsWith('mongodb+srv://')) dns.setServers(['1.1.1.1', '1.0.0.1']);

try {
  await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 15000 });
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') throw new Error('ADMIN_EMAIL already belongs to a non-admin account. Choose a separate administrator email.');
    existing.name = name;
    existing.role = 'admin';
    existing.active = true;
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Updated administrator account: ${email}`);
  } else {
    await User.create({ name, email, passwordHash, role: 'admin', active: true });
    console.log(`Created administrator account: ${email}`);
  }
  console.log('Sign in at /login. Keep ADMIN_PASSWORD private and remove it from shared screenshots.');
} finally {
  await mongoose.disconnect();
}
