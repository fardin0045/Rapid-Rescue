import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  Invoice,
  Payment,
  ProviderLedger,
  Driver,
  Provider,
} from '../models/index.js';
import { check } from './domain.js';
import { notifyUser } from '../sockets/realtime.js';

export function sslCommerzConfig() {
  const live = process.env.SSLCOMMERZ_IS_LIVE === 'true';
  return {
    enabled: Boolean(
      process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD,
    ),
    live,
    storeId: process.env.SSLCOMMERZ_STORE_ID || '',
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || '',
    initUrl: live
      ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php',
    validationUrl: live
      ? 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php',
  };
}

export function newTransactionId() {
  return `RR${Date.now()}${crypto.randomBytes(4).toString('hex').toUpperCase()}`.slice(
    0,
    30,
  );
}

export async function recordPaidPayment(paymentId, gateway = {}) {
  let result = null;
  await mongoose.connection.transaction(async (session) => {
    const payment = await Payment.findById(paymentId).session(session);
    check(payment, 404, 'Payment record not found');
    if (payment.status === 'PAID') {
      result = { alreadyPaid: true, invoiceId: payment.invoiceId };
      return;
    }

    const invoice = await Invoice.findById(payment.invoiceId).session(session);
    check(invoice, 404, 'Invoice not found');
    const paymentIsCurrent =
      !invoice.lastPaymentId ||
      String(invoice.lastPaymentId) === String(payment._id);
    if (invoice.paymentStatus === 'PAID' || !paymentIsCurrent) {
      payment.status = 'FAILED';
      payment.failureReason =
        invoice.paymentStatus === 'PAID'
          ? 'Invoice was already paid by another payment attempt. Review any gateway charge for refund.'
          : 'This payment attempt was superseded by another selected payment method. Review any gateway charge for refund.';
      payment.metadata = {
        ...(payment.metadata || {}),
        duplicateSuccessfulCharge: payment.method === 'SSLCOMMERZ',
        refundReviewRequired: payment.method === 'SSLCOMMERZ',
      };
      await payment.save({ session });
      result = {
        alreadyPaid: invoice.paymentStatus === 'PAID',
        duplicateCharge: payment.method === 'SSLCOMMERZ',
        invoiceId: invoice._id,
      };
      return;
    }

    payment.status = 'PAID';
    payment.paidAt = new Date();
    payment.gatewayValidationId = gateway.val_id || payment.gatewayValidationId;
    payment.gatewayStatus = gateway.status || 'VALID';
    payment.gatewayBankTransactionId = gateway.bank_tran_id || '';
    payment.gatewayCardType = gateway.card_type || '';
    payment.metadata = { ...(payment.metadata || {}), validatedAt: new Date() };
    await payment.save({ session });

    invoice.paymentStatus = 'PAID';
    invoice.paymentMethod = payment.method;
    invoice.paidAt = payment.paidAt;
    invoice.lastPaymentId = payment._id;
    await invoice.save({ session });

    const isCash = payment.method === 'CASH';
    await ProviderLedger.updateOne(
      { invoiceId: invoice._id },
      {
        $setOnInsert: {
          providerId: invoice.providerId,
          invoiceId: invoice._id,
          assignmentId: invoice.assignmentId,
          paymentId: payment._id,
          collectionMethod: payment.method,
          settlementDirection: isCash
            ? 'PROVIDER_OWES_PLATFORM'
            : 'PLATFORM_OWES_PROVIDER',
          grossTaka: invoice.finalTotalTaka,
          platformCommissionTaka: invoice.platformCommissionTaka,
          providerNetTaka: invoice.providerNetTaka,
          settlementStatus: 'OPEN',
          note: isCash
            ? 'Provider collected cash from the reporter. The platform commission is due from the provider.'
            : 'Platform received the online payment. Provider net earnings are payable by the platform.',
        },
      },
      { upsert: true, session },
    );
    result = { alreadyPaid: false, invoiceId: invoice._id };
  });

  if (result?.invoiceId) {
    const invoice = await Invoice.findById(result.invoiceId)
      .select('reporterId driverId providerId')
      .lean();
    if (invoice?.reporterId) notifyUser(invoice.reporterId, 'incident:changed');
    if (invoice?.driverId) {
      const driver = await Driver.findById(invoice.driverId)
        .select('userId')
        .lean();
      if (driver?.userId) notifyUser(driver.userId, 'dispatch:changed');
    }
    if (invoice?.providerId) {
      const provider = await Provider.findById(invoice.providerId)
        .select('ownerUserId')
        .lean();
      if (provider?.ownerUserId)
        notifyUser(provider.ownerUserId, 'incident:changed');
    }
  }
  return result;
}

export async function validateSslCommerzTransaction(payload) {
  const config = sslCommerzConfig();
  check(
    config.enabled,
    503,
    'Online payment is not configured. Please use cash or contact support.',
  );
  check(payload?.val_id, 400, 'Payment gateway validation ID is missing');
  const url = new URL(config.validationUrl);
  url.searchParams.set('val_id', String(payload.val_id));
  url.searchParams.set('store_id', config.storeId);
  url.searchParams.set('store_passwd', config.storePassword);
  url.searchParams.set('format', 'json');
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await response.json().catch(() => null);
  check(
    response.ok && data,
    502,
    'Could not verify the payment with SSLCommerz',
  );
  check(
    ['VALID', 'VALIDATED'].includes(String(data.status || '').toUpperCase()),
    402,
    'SSLCommerz did not validate this payment',
  );
  return data;
}

export async function expireStaleOnlinePayments() {
  const now = new Date();
  const stale = await Payment.find({
    method: 'SSLCOMMERZ',
    status: 'INITIATED',
    expiresAt: { $lte: now },
  })
    .select('_id invoiceId')
    .lean();
  if (!stale.length) return 0;
  const paymentIds = stale.map((item) => item._id);
  await Payment.updateMany(
    { _id: { $in: paymentIds }, status: 'INITIATED' },
    {
      $set: {
        status: 'FAILED',
        failureReason: 'Online checkout session expired before confirmation.',
      },
    },
  );
  await Invoice.updateMany(
    { lastPaymentId: { $in: paymentIds }, paymentStatus: 'PENDING' },
    { $set: { paymentStatus: 'FAILED' } },
  );
  return stale.length;
}
