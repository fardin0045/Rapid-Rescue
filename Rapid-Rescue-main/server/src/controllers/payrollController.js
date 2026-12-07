import mongoose from 'mongoose';
import { z } from 'zod';
import { Provider, Driver, DriverPayroll } from '../models/index.js';
import { check } from '../services/domain.js';

const money = z.number().int().min(0).max(10000000);
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');
const paySchema = z.object({
  amountTaka: z.number().int().positive().max(10000000),
  method: z.enum(['cash', 'bkash', 'bank']),
  reference: z.string().trim().max(120).default(''),
}).strict();
const disputeSchema = z.object({ confirmation: z.enum(['confirmed', 'disputed']), reason: z.string().trim().max(300).default('') }).strict();
const monthOf = date => { const parts = new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit'}).formatToParts(date); return `${parts.find(p=>p.type==='year').value}-${parts.find(p=>p.type==='month').value}`; };
const bdMonth = () => monthOf(new Date());
const validMonth = m => { const month = monthSchema.parse(m); check(month <= bdMonth(), 400, 'Future payroll periods are not allowed'); return month; };
const present = row => {
  const p = row.toObject ? row.toObject() : row;
  const paidTaka = p.payments.reduce((n, v) => n + v.amountTaka, 0);
  return { ...p, paidTaka, dueTaka: Math.max(0, p.salaryTaka - paidTaka) };
};
async function providerOf(userId) {
  const provider = await Provider.findOne({ ownerUserId: userId });
  check(provider, 404, 'Provider not found');
  check(provider.status === 'approved', 403, 'Provider approval required');
  return provider;
}
async function ownedDriver(provider, id) {
  check(mongoose.isValidObjectId(id), 400, 'Invalid driver ID');
  const driver = await Driver.findOne({ _id: id, providerId: provider._id });
  check(driver, 404, 'Driver not found in your fleet');
  return driver;
}
const done = fn => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

export const setDriverSalary = done(async (req, res) => {
  const { monthlySalaryTaka } = z.object({ monthlySalaryTaka: money }).strict().parse(req.body);
  const provider = await providerOf(req.user._id);
  const driver = await ownedDriver(provider, req.params.driverId);
  driver.monthlySalaryTaka = monthlySalaryTaka;
  await driver.save();
  res.json({ driverId: driver._id, monthlySalaryTaka: driver.monthlySalaryTaka, note: 'Only newly generated payroll periods use this amount. Existing payroll records are unchanged.' });
});

export const providerPayroll = done(async (req, res) => {
  const provider = await providerOf(req.user._id);
  const month = req.query.month ? monthSchema.parse(req.query.month) : bdMonth();
  const drivers = await Driver.find({ providerId: provider._id }).select('name monthlySalaryTaka createdAt').lean();
  const rows = await DriverPayroll.find({ providerId: provider._id, month }).sort({ createdAt: -1 }).lean();
  res.json({ month, drivers, payrolls: rows.map(present) });
});

export const createPayroll = done(async (req, res) => {
  const { month } = z.object({ month: monthSchema }).strict().parse(req.body);
  validMonth(month);
  const provider = await providerOf(req.user._id);
  const driver = await ownedDriver(provider, req.params.driverId);
  check(driver.monthlySalaryTaka > 0, 400, 'Set a monthly salary first');
  const started = monthOf(new Date(driver.createdAt));
  check(month >= started, 400, 'Cannot create payroll before driver registration');
  const row = await DriverPayroll.findOneAndUpdate(
    { driverId: driver._id, month },
    { $setOnInsert: { providerId: provider._id, driverId: driver._id, month, salaryTaka: driver.monthlySalaryTaka, payments: [] } },
    { upsert: true, new: true, runValidators: true },
  );
  res.json(present(row));
});

export const recordSalaryPayment = done(async (req, res) => {
  const input = paySchema.parse(req.body);
  const provider = await providerOf(req.user._id);
  await ownedDriver(provider, req.params.driverId);
  validMonth(req.params.month);
  check(input.method === 'cash' || input.reference, 400, 'Transaction reference required for bank and bKash');
  let output;
  await mongoose.connection.transaction(async session => {
    const row = await DriverPayroll.findOne({ providerId: provider._id, driverId: req.params.driverId, month: req.params.month }).session(session);
    check(row, 404, 'Create the monthly payroll first');
    const remaining = row.salaryTaka - row.payments.reduce((n, v) => n + v.amountTaka, 0);
    check(input.amountTaka <= remaining, 400, 'Payment exceeds unpaid salary');
    row.payments.push({ ...input, recordedBy: req.user._id, confirmation: 'pending' });
    await row.save({ session });
    output = present(row);
  });
  res.status(201).json(output);
});

export const driverPayroll = done(async (req, res) => {
  const driver = await Driver.findOne({ userId: req.user._id });
  check(driver, 404, 'Driver profile not found');
  const rows = await DriverPayroll.find({ driverId: driver._id }).sort({ month: -1 }).limit(24).lean();
  res.json({ monthlySalaryTaka: driver.monthlySalaryTaka || 0, payrolls: rows.map(present) });
});

export const confirmSalaryPayment = done(async (req, res) => {
  const { confirmation, reason } = disputeSchema.parse(req.body);
  check(confirmation !== 'disputed' || reason.length >= 5, 400, 'Please explain the payment issue');
  check(mongoose.isValidObjectId(req.params.payrollId) && mongoose.isValidObjectId(req.params.paymentId), 400, 'Invalid payment reference');
  const driver = await Driver.findOne({ userId: req.user._id });
  check(driver, 404, 'Driver not found');
  const row = await DriverPayroll.findOneAndUpdate(
    { _id: req.params.payrollId, driverId: driver._id, 'payments._id': req.params.paymentId, 'payments.confirmation': 'pending' },
    { $set: { 'payments.$.confirmation': confirmation, 'payments.$.confirmedAt': new Date(), 'payments.$.disputeReason': confirmation === 'disputed' ? reason : '' } },
    { new: true, runValidators: true },
  );
  check(row, 409, 'Payment is missing or already reviewed');
  res.json(present(row));
});
