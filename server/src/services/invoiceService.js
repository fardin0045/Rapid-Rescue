import crypto from 'node:crypto';
import { Emergency, FareQuote, Invoice } from '../models/index.js';
import { calculateInvoiceAmounts } from './invoiceMath.js';
import { isValidTaka } from './takaMath.js';

function makeInvoiceNumber() {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `RR-${day}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function createInvoiceForCompletedAssignment(assignment, session) {
  const existingQuery = Invoice.findOne({ assignmentId: assignment._id });
  const existing = await existingQuery.session(session);
  if (existing) return existing;

  const quote = assignment.fareQuoteId
    ? await FareQuote.findById(assignment.fareQuoteId).session(session)
    : null;

  const emergency = await Emergency.findById(assignment.emergencyId).select('reporterId').session(session);
  const base = {
    invoiceNumber: makeInvoiceNumber(),
    emergencyId: assignment.emergencyId,
    assignmentId: assignment._id,
    fareQuoteId: quote?._id,
    reporterId: emergency?.reporterId,
    driverId: assignment.driverId,
    providerId: assignment.providerId,
    ambulanceId: assignment.ambulanceId,
    ambulanceType: quote?.ambulanceType || 'basic',
    currency: 'BDT',
    issuedAt: new Date(),
    destinationName: assignment.destinationHospital?.name || quote?.destinationName || '',
    distanceMeters: quote?.distanceMeters,
    distanceSource: quote?.distanceSource || null,
  };

  if (!quote || !isValidTaka(quote.estimatedTotalTaka) || quote.estimatedTotalTaka < 1) {
    const [invoice] = await Invoice.create([{
      ...base,
      invoiceStatus: 'NEEDS_REVIEW',
      paymentStatus: 'NOT_READY',
      fareBasis: 'ADMIN_REVIEW',
      adminNote: 'No accepted platform fare quote was available at trip completion. An administrator must review and issue the invoice.',
    }], { session });
    return invoice;
  }

  const amounts = calculateInvoiceAmounts({
    quote, arrivedAt: assignment.arrivedAt, transportingAt: assignment.transportingAt,
  });

  const [invoice] = await Invoice.create([{
    ...base,
    reporterId: quote.reporterId,
    ambulanceType: quote.ambulanceType,
    invoiceStatus: 'ISSUED',
    paymentStatus: 'UNPAID',
    fareBasis: 'ACCEPTED_QUOTE',
    lineItems: amounts.lineItems,
    waitingMinutes: amounts.waitingMinutes,
    waitingChargeTaka: amounts.waitingChargeTaka,
    subtotalTaka: amounts.subtotalTaka,
    finalTotalTaka: amounts.finalTotalTaka,
    commissionRateBps: amounts.commissionRateBps,
    platformCommissionTaka: amounts.platformCommissionTaka,
    providerNetTaka: amounts.providerNetTaka,
    adminNote: 'Final invoice uses the accepted platform fare quote. Waiting time is charged only when a non-zero platform waiting rate is configured; tolls and taxes are excluded.',
  }], { session });
  return invoice;
}

export function invoiceView(invoice) {
  if (!invoice) return null;
  return {
    _id: invoice._id,
    invoiceNumber: invoice.invoiceNumber,
    invoiceStatus: invoice.invoiceStatus,
    paymentStatus: invoice.paymentStatus,
    paymentMethod: invoice.paymentMethod || null,
    currency: invoice.currency || 'BDT',
    destinationName: invoice.destinationName || '',
    distanceMeters: invoice.distanceMeters ?? null,
    waitingMinutes: invoice.waitingMinutes ?? 0,
    waitingChargeTaka: invoice.waitingChargeTaka ?? 0,
    distanceSource: invoice.distanceSource || null,
    lineItems: invoice.lineItems || [],
    subtotalTaka: invoice.subtotalTaka ?? null,
    finalTotalTaka: invoice.finalTotalTaka ?? null,
    commissionRateBps: invoice.commissionRateBps ?? 1000,
    platformCommissionTaka: invoice.platformCommissionTaka ?? null,
    providerNetTaka: invoice.providerNetTaka ?? null,
    issuedAt: invoice.issuedAt || invoice.createdAt,
    paidAt: invoice.paidAt || null,
    adminNote: invoice.adminNote || '',
    lastPaymentId: invoice.lastPaymentId || null,
  };
}
