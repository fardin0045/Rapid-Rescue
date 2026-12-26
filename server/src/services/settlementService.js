import mongoose from 'mongoose';
import { z } from 'zod';
import { Provider, ProviderLedger, SettlementTransfer, AdminAuditLog } from '../models/index.js';
import { check } from './domain.js';
import { takaToUnits, unitsToTaka, isValidTaka } from './takaMath.js';

export const paymentSchema = z.object({
  ledgerId: z.string().trim(),
  amountTaka: z.number().positive().max(1_000_000).refine(isValidTaka),
  method: z.enum(['BKASH', 'BANK', 'CASH', 'OTHER']),
  reference: z.string().trim().min(3).max(120),
  note: z.string().trim().max(500).optional(),
  transferConfirmed: z.boolean().optional(),
}).strict();
export const decisionSchema = z.object({
  decision: z.enum(['CONFIRM', 'REJECT']),
  note: z.string().trim().max(500).optional(),
}).strict();

export function amountOf(entry) {
  return takaToUnits(entry.settlementDirection === 'PROVIDER_OWES_PLATFORM'
    ? entry.platformCommissionTaka : entry.providerNetTaka);
}
export function remainingUnits(entry) {
  if (entry.settlementStatus === 'SETTLED') return 0; // legacy completed entries
  return Math.max(0, amountOf(entry) - (entry.settledUnits || 0));
}
export function ledgerView(entry) {
  const e = entry.toObject ? entry.toObject() : entry;
  return { ...e, remainingTaka: unitsToTaka(remainingUnits(e)), settledTaka: unitsToTaka(e.settlementStatus === 'SETTLED' ? amountOf(e) : (e.settledUnits || 0)) };
}
export function transferView(t) {
  const obj = t.toObject ? t.toObject() : t;
  return {
    _id: obj._id, providerId: obj.providerId?._id || obj.providerId,
    provider: obj.providerId?.name || '', ledgerId: obj.ledgerId?._id || obj.ledgerId,
    invoiceNumber: obj.ledgerId?.invoiceId?.invoiceNumber || '',
    direction: obj.direction, amountTaka: unitsToTaka(obj.amountUnits),
    method: obj.method, reference: obj.reference, note: obj.note,
    status: obj.status, reviewNote: obj.reviewNote, createdAt: obj.createdAt, reviewedAt: obj.reviewedAt,
  };
}
async function findLedger(id, session) {
  check(mongoose.isValidObjectId(id), 400, 'Invalid invoice ledger ID');
  const ledger = await ProviderLedger.findById(id).session(session);
  check(ledger, 404, 'Invoice ledger not found');
  return ledger;
}
async function audit(adminId, action, transfer, session) {
  await AdminAuditLog.create([{
    adminId, action, targetType: 'SettlementTransfer', targetId: String(transfer._id),
    details: { ledgerId: String(transfer.ledgerId), amountTaka: unitsToTaka(transfer.amountUnits), reference: transfer.reference },
  }], { session });
}
// Provider submits proof of a commission remittance. It does NOT reduce dues.
export async function submitCommission(req, res, next) {
  try {
    const input = paymentSchema.parse(req.body);
    check(!input.transferConfirmed, 400, 'Provider payments require administrator verification');
    const provider = await Provider.findOne({ ownerUserId: req.user._id });
    check(provider?.status === 'approved', 403, 'Approved provider required');
    const ledger = await findLedger(input.ledgerId, null);
    check(String(ledger.providerId) === String(provider._id), 403, 'Invoice does not belong to your provider');
    check(ledger.settlementDirection === 'PROVIDER_OWES_PLATFORM', 400, 'Only platform commission can be remitted');
    const amountUnits = takaToUnits(input.amountTaka);
    check(amountUnits <= remainingUnits(ledger), 400, 'Amount exceeds outstanding commission');
    check(amountUnits > 0, 409, 'This invoice is already settled');
    const existing = await SettlementTransfer.exists({ ledgerId: ledger._id, status: 'PENDING' });
    check(!existing, 409, 'A commission payment is already awaiting review for this invoice');
    const transfer = await SettlementTransfer.create({
      providerId: provider._id, ledgerId: ledger._id, direction: ledger.settlementDirection,
      amountUnits, method: input.method, reference: input.reference, note: input.note || '',
      createdBy: req.user._id, status: 'PENDING',
    });
    res.status(201).json({ transfer: transferView(transfer), message: 'Payment submitted for admin review. Balance has not changed.' });
  } catch (error) {
    if (error.code === 11000) return next(Object.assign(new Error('A payment for this invoice is already pending'), { status: 409 }));
    next(error);
  }
}

// Admin records an actual transfer to a provider. No bank/mobile-money API is called.
export async function recordProviderPayout(req, res, next) {
  const session = await mongoose.startSession();
  try {
    const input = paymentSchema.parse(req.body);
    check(input.transferConfirmed === true, 400, 'Confirm that the real-world transfer has been completed');
    let result;
    await session.withTransaction(async () => {
      const ledger = await findLedger(input.ledgerId, session);
      check(ledger.settlementDirection === 'PLATFORM_OWES_PROVIDER', 400, 'This invoice requires commission collection, not a provider payout');
      const amountUnits = takaToUnits(input.amountTaka);
      check(amountUnits > 0 && amountUnits <= remainingUnits(ledger), 409, 'Payment exceeds remaining provider payout');
      const [transfer] = await SettlementTransfer.create([{
        providerId: ledger.providerId, ledgerId: ledger._id, direction: ledger.settlementDirection,
        amountUnits, method: input.method, reference: input.reference, note: input.note || '',
        createdBy: req.user._id, reviewedBy: req.user._id, reviewedAt: new Date(), status: 'CONFIRMED',
      }], { session });
      ledger.settledUnits = (ledger.settledUnits || 0) + amountUnits;
      if (remainingUnits(ledger) === 0) {
        ledger.settlementStatus = 'SETTLED'; ledger.settledAt = new Date(); ledger.settlementReference = transfer.reference;
      }
      await ledger.save({ session });
      await audit(req.user._id, 'PROVIDER_PAYOUT_RECORDED', transfer, session);
      result = { transfer: transferView(transfer), remainingTaka: unitsToTaka(remainingUnits(ledger)) };
    });
    res.status(201).json(result);
  } catch (error) {
    if (error.code === 11000) return next(Object.assign(new Error('This transaction reference has already been confirmed for the invoice'), { status: 409 }));
    next(error);
  }
  finally { await session.endSession(); }
}

export async function reviewCommission(req, res, next) {
  const session = await mongoose.startSession();
  try {
    check(mongoose.isValidObjectId(req.params.transferId), 400, 'Invalid transfer ID');
    const input = decisionSchema.parse(req.body);
    let result;
    await session.withTransaction(async () => {
      const transfer = await SettlementTransfer.findById(req.params.transferId).session(session);
      check(transfer, 404, 'Payment request not found');
      check(transfer.status === 'PENDING' && transfer.direction === 'PROVIDER_OWES_PLATFORM', 409, 'This commission payment is not pending');
      const ledger = await findLedger(transfer.ledgerId, session);
      if (input.decision === 'CONFIRM') {
        check(transfer.amountUnits <= remainingUnits(ledger), 409, 'Payment exceeds remaining commission');
        ledger.settledUnits = (ledger.settledUnits || 0) + transfer.amountUnits;
        if (remainingUnits(ledger) === 0) {
          ledger.settlementStatus = 'SETTLED'; ledger.settledAt = new Date(); ledger.settlementReference = transfer.reference;
        }
        await ledger.save({ session });
      }
      transfer.status = input.decision === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED';
      transfer.reviewNote = input.note || '';
      transfer.reviewedBy = req.user._id;
      transfer.reviewedAt = new Date();
      await transfer.save({ session });
      await audit(req.user._id, input.decision === 'CONFIRM' ? 'COMMISSION_PAYMENT_CONFIRMED' : 'COMMISSION_PAYMENT_REJECTED', transfer, session);
      result = { transfer: transferView(transfer), remainingTaka: unitsToTaka(remainingUnits(ledger)) };
    });
    res.json(result);
  } catch (error) {
    if (error.code === 11000) return next(Object.assign(new Error('This transaction reference has already been confirmed for the invoice'), { status: 409 }));
    next(error);
  }
  finally { await session.endSession(); }
}

const transfersQuery = () => SettlementTransfer.find().sort({ createdAt: -1 }).limit(500)
  .populate('providerId', 'name').populate({path:'ledgerId', select:'invoiceId', populate:{path:'invoiceId', select:'invoiceNumber'}}).lean();
export async function listAdminTransfers(req, res, next) {
  try { res.json((await transfersQuery()).map(transferView)); } catch (error) { next(error); }
}
export async function listMyTransfers(req, res, next) {
  try {
    const provider = await Provider.findOne({ ownerUserId: req.user._id });
    check(provider, 404, 'Provider not found');
    const rows = await SettlementTransfer.find({ providerId: provider._id }).sort({ createdAt: -1 }).limit(150)
      .populate({path:'ledgerId', select:'invoiceId', populate:{path:'invoiceId', select:'invoiceNumber'}}).lean();
    res.json(rows.map(transferView));
  } catch (error) { next(error); }
}
