import mongoose from 'mongoose';
import { z } from 'zod';
import { Invoice, Payment, Assignment, Driver } from '../models/index.js';
import { check } from '../services/domain.js';
import { invoiceView } from '../services/invoiceService.js';
import { isValidTaka, takaToUnits } from '../services/takaMath.js';
import { newTransactionId, recordPaidPayment, sslCommerzConfig, validateSslCommerzTransaction } from '../services/paymentService.js';

const onlineSchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number for online payment'),
}).strict();

const cashReceiptSchema = z.object({
  amountTaka: z.number().positive().refine(isValidTaka, 'Enter a valid amount in Taka'),
  acknowledged: z.literal(true),
}).strict();

// Only the assigned driver can report cash they have physically received.
// It never marks a gateway / mobile-wallet transaction as paid.
export async function confirmTripCashCollected(req, res, next) {
  try {
    check(mongoose.isValidObjectId(req.params.assignmentId), 400, 'Invalid assignment ID');
    const input = cashReceiptSchema.parse(req.body);
    const driver = await Driver.findOne({ userId: req.user._id, approval: 'approved' })
      .select('_id').lean();
    check(driver, 403, 'Approved driver access required');

    const payment = await mongoose.connection.transaction(async (session) => {
      const assignment = await Assignment.findOne({
        _id: req.params.assignmentId, driverId: driver._id,
        status: 'COMPLETED', active: false,
      }).session(session);
      check(assignment, 404, 'Completed trip not found for this driver');
      const invoice = await Invoice.findOne({
        assignmentId: assignment._id, driverId: driver._id,
      }).session(session);
      check(invoice && invoice.invoiceStatus === 'ISSUED', 409,
        'The trip invoice needs review before payment can be collected');
      check(isValidTaka(invoice.finalTotalTaka) && invoice.finalTotalTaka > 0,
        409, 'The final trip fare is not ready');
      check(takaToUnits(invoice.finalTotalTaka) === takaToUnits(input.amountTaka), 409,
        'The amount has changed. Refresh the invoice before confirming cash');

      if (invoice.paymentStatus === 'PAID') {
        check(invoice.paymentMethod === 'CASH', 409,
          'This invoice has already been paid online');
        const existingPaid = await Payment.findOne({
          _id: invoice.lastPaymentId, method: 'CASH', status: 'PAID',
        }).session(session);
        check(existingPaid, 409, 'Cash payment confirmation could not be verified');
        return existingPaid; // safe on retry, no duplicate receipt
      }
      check(!(invoice.paymentStatus === 'PENDING' && invoice.paymentMethod === 'SSLCOMMERZ'),
        409, 'Online payment is pending verification. Do not collect cash until it is resolved');

      let currentPayment = invoice.lastPaymentId
        ? await Payment.findById(invoice.lastPaymentId).session(session)
        : null;
      if (currentPayment && currentPayment.method === 'CASH' &&
        currentPayment.status === 'AWAITING_CASH') return currentPayment;

      const [created] = await Payment.create([{
        invoiceId: invoice._id,
        emergencyId: invoice.emergencyId,
        assignmentId: invoice.assignmentId,
        reporterId: invoice.reporterId,
        driverId: invoice.driverId,
        providerId: invoice.providerId,
        method: 'CASH', status: 'AWAITING_CASH',
        amountTaka: invoice.finalTotalTaka,
        currency: 'BDT', transactionId: newTransactionId(),
        metadata: {
          receiptSource: 'ASSIGNED_DRIVER',
          confirmedByUserId: String(req.user._id),
          confirmedAt: new Date().toISOString(),
          acknowledgedPhysicalReceipt: true,
        },
      }], { session });
      invoice.lastPaymentId = created._id;
      invoice.paymentMethod = 'CASH';
      invoice.paymentStatus = 'PENDING';
      await invoice.save({ session });
      return created;
    });

    const result = await recordPaidPayment(payment._id);
    res.json({ ok: true, ...result, paymentId: payment._id });
  } catch (error) { next(error); }
}

export async function getPaymentOptions(req, res) {
  const gateway = sslCommerzConfig();
  const publicUrl = process.env.PUBLIC_API_URL || '';
  const callbackReady = /^https:\/\/[^/]+/i.test(publicUrl)
    && !/YOUR_PUBLIC_API_DOMAIN/i.test(publicUrl);
  res.json({
    cash: { available: true },
    online: {
      available: gateway.enabled && callbackReady,
      environment: gateway.live ? 'live' : 'sandbox',
      message: !gateway.enabled ? 'SSLCommerz merchant credentials are not configured.'
        : !callbackReady ? 'Configure a public HTTPS callback URL to use checkout.'
        : gateway.live ? 'Live checkout is configured.' : 'Sandbox test checkout is configured. No real money is collected.',
    },
  });
}

function clientRedirect(status, invoiceId) {
  const base = process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173';
  const url = new URL('/payment/result', base);
  url.searchParams.set('status', status);
  if (invoiceId) url.searchParams.set('invoice', String(invoiceId));
  return url.toString();
}

async function ownedInvoice(invoiceId, reporterId) {
  check(mongoose.isValidObjectId(invoiceId), 400, 'Invalid invoice ID');
  const invoice = await Invoice.findOne({ _id: invoiceId, reporterId });
  check(invoice, 404, 'Invoice not found');
  check(invoice.invoiceStatus === 'ISSUED' && isValidTaka(invoice.finalTotalTaka) && invoice.finalTotalTaka > 0,
    409, 'This invoice is not ready for payment. Please contact support.');
  return invoice;
}

export async function getMyInvoice(req, res, next) {
  try {
    const invoice = await ownedInvoice(req.params.invoiceId, req.user._id);
    const payments = await Payment.find({ invoiceId: invoice._id }).sort({ createdAt: -1 }).limit(10).lean();
    res.json({ invoice: invoiceView(invoice), payments: payments.map(p => ({
      _id: p._id, method: p.method, status: p.status, amountTaka: p.amountTaka,
      transactionId: p.transactionId, createdAt: p.createdAt, paidAt: p.paidAt,
      failureReason: p.failureReason || '',
    })) });
  } catch (error) { next(error); }
}

export async function chooseCashPayment(req, res, next) {
  try {
    const invoice = await ownedInvoice(req.params.invoiceId, req.user._id);
    const result = await mongoose.connection.transaction(async session => {
      const current = await Invoice.findOne({ _id: invoice._id, reporterId: req.user._id }).session(session);
      check(current, 404, 'Invoice not found');
      check(current.paymentStatus !== 'PAID', 409, 'This invoice has already been paid');
      check(!(current.paymentStatus === 'PENDING' && current.paymentMethod === 'SSLCOMMERZ'), 409,
        'An online payment attempt is still pending. Wait for its result before switching to cash.');
      const existing = await Payment.findOne({ invoiceId: current._id, method: 'CASH', status: 'AWAITING_CASH' }).session(session);
      if (existing) return { payment: existing, invoice: current };
      const [payment] = await Payment.create([{
        invoiceId: current._id, emergencyId: current.emergencyId,
        assignmentId: current.assignmentId, reporterId: current.reporterId,
        driverId: current.driverId, providerId: current.providerId,
        method: 'CASH', status: 'AWAITING_CASH', amountTaka: current.finalTotalTaka,
        currency: 'BDT', transactionId: newTransactionId(),
      }], { session });
      current.paymentMethod = 'CASH';
      current.paymentStatus = 'PENDING';
      current.lastPaymentId = payment._id;
      await current.save({ session });
      return { payment, invoice: current };
    });
    res.status(201).json({ ok: true, paymentId: result.payment._id, status: result.payment.status, invoice: invoiceView(result.invoice) });
  } catch (error) { next(error); }
}

export async function startOnlinePayment(req, res, next) {
  try {
    const { phone } = onlineSchema.parse(req.body);
    const invoice = await ownedInvoice(req.params.invoiceId, req.user._id);
    const gateway = sslCommerzConfig();
    check(gateway.enabled, 503, 'Online payment is not configured yet. Add SSLCommerz test credentials to the server .env file or choose cash.');
    const publicApi = process.env.PUBLIC_API_URL;
    check(publicApi && /^https:\/\//i.test(publicApi), 503,
      'Online payment requires a public HTTPS API URL so SSLCommerz can verify callbacks. Configure PUBLIC_API_URL.');

    const transactionId = newTransactionId();
    const payment = await mongoose.connection.transaction(async session => {
      const current = await Invoice.findOne({ _id: invoice._id, reporterId: req.user._id }).session(session);
      check(current, 404, 'Invoice not found');
      check(current.paymentStatus !== 'PAID', 409, 'This invoice has already been paid');
      check(!(current.paymentStatus === 'PENDING'), 409, 'A payment attempt is already awaiting confirmation. Wait for its result before trying again.');
      const [created] = await Payment.create([{
        invoiceId: current._id, emergencyId: current.emergencyId,
        assignmentId: current.assignmentId, reporterId: current.reporterId,
        driverId: current.driverId, providerId: current.providerId,
        method: 'SSLCOMMERZ', status: 'INITIATED', amountTaka: current.finalTotalTaka,
        currency: 'BDT', transactionId, expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      }], { session });
      current.paymentMethod = 'SSLCOMMERZ';
      current.paymentStatus = 'PENDING';
      current.lastPaymentId = created._id;
      await current.save({ session });
      return created;
    });

    const amount = payment.amountTaka.toFixed(2);
    const callbackBase = `${publicApi.replace(/\/$/, '')}/api/payments/sslcommerz`;
    const form = new URLSearchParams({
      store_id: gateway.storeId,
      store_passwd: gateway.storePassword,
      total_amount: amount,
      currency: 'BDT',
      tran_id: transactionId,
      success_url: `${callbackBase}/success`,
      fail_url: `${callbackBase}/fail`,
      cancel_url: `${callbackBase}/cancel`,
      ipn_url: `${callbackBase}/ipn`,
      shipping_method: 'NO',
      product_name: `RapidRescue ambulance ${invoice.invoiceNumber}`,
      product_category: 'Ambulance service',
      product_profile: 'general',
      cus_name: req.user.name || 'RapidRescue customer',
      cus_email: req.user.email,
      cus_add1: 'Bangladesh',
      cus_city: 'Dhaka',
      cus_postcode: '1000',
      cus_country: 'Bangladesh',
      cus_phone: phone,
      value_a: String(invoice._id),
      value_b: String(payment._id),
    });

    let response;
    let result;
    try {
      response = await fetch(gateway.initUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: form,
      });
      result = await response.json().catch(() => null);
    } catch (gatewayError) {
      await Payment.updateOne({ _id: payment._id, status: 'INITIATED' }, {
        $set: { status: 'FAILED', failureReason: 'Could not connect to SSLCommerz to start checkout.' },
      });
      await Invoice.updateOne({ _id: invoice._id, lastPaymentId: payment._id, paymentStatus: 'PENDING' }, {
        $set: { paymentStatus: 'FAILED' },
      });
      check(false, 502, 'Could not connect to SSLCommerz. You can retry or choose cash.');
    }

    if (!response.ok || !result?.GatewayPageURL) {
      const reason = result?.failedreason || result?.error || 'SSLCommerz could not initialize the payment session';
      await Payment.updateOne({ _id: payment._id, status: 'INITIATED' }, { $set: { status: 'FAILED', failureReason: String(reason).slice(0, 500) } });
      await Invoice.updateOne({ _id: invoice._id, lastPaymentId: payment._id, paymentStatus: 'PENDING' }, { $set: { paymentStatus: 'FAILED' } });
      return res.status(502).json({ error: String(reason) });
    }

    payment.gatewaySessionKey = result.sessionkey || '';
    payment.metadata = { gatewayStatus: result.status || 'SUCCESS' };
    await payment.save();
    res.status(201).json({ ok: true, gatewayUrl: result.GatewayPageURL, paymentId: payment._id });
  } catch (error) { next(error); }
}

export async function confirmCashCollected(req, res, next) {
  try {
    check(mongoose.isValidObjectId(req.params.paymentId), 400, 'Invalid payment ID');
    const driver = await Driver.findOne({ userId: req.user._id }).select('_id approval').lean();
    check(driver?.approval === 'approved', 403, 'Approved driver account required');
    const payment = await Payment.findOne({ _id: req.params.paymentId, driverId: driver._id, method: 'CASH' });
    check(payment, 404, 'Cash payment not found for this driver');
    check(payment.status === 'AWAITING_CASH' || payment.status === 'PAID', 409, 'This cash payment is no longer awaiting collection');
    const assignment = await Assignment.findOne({ _id: payment.assignmentId, driverId: driver._id, status: 'COMPLETED', active: false }).lean();
    check(assignment, 409, 'Cash can only be confirmed after the trip is completed');
    const result = await recordPaidPayment(payment._id);
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
}

async function markGatewayFailure(payload, status) {
  const transactionId = payload?.tran_id;
  if (!transactionId) return null;
  const payment = await Payment.findOne({ transactionId, method: 'SSLCOMMERZ' });
  if (!payment || payment.status === 'PAID') return payment;
  payment.status = status;
  payment.failureReason = String(payload?.error || payload?.failedreason || `Gateway ${status.toLowerCase()}`).slice(0, 500);
  payment.gatewayStatus = payload?.status || status;
  await payment.save();
  await Invoice.updateOne({ _id: payment.invoiceId, paymentStatus: 'PENDING', lastPaymentId: payment._id }, {
    $set: { paymentStatus: 'FAILED' },
  });
  return payment;
}

export async function sslCommerzSuccess(req, res) {
  const payload = { ...(req.body || {}), ...(req.query || {}) };
  try {
    const transactionId = String(payload.tran_id || '');
    const payment = await Payment.findOne({ transactionId, method: 'SSLCOMMERZ' });
    check(payment, 404, 'Payment transaction not found');
    const validated = await validateSslCommerzTransaction(payload);
    check(String(validated.tran_id) === payment.transactionId, 400, 'Gateway transaction reference does not match');
    const validatedAmount = Number(validated.amount);
    check(isValidTaka(validatedAmount) && takaToUnits(validatedAmount) === takaToUnits(payment.amountTaka), 400, 'Gateway amount does not match the invoice');
    check(String(validated.currency || '').toUpperCase() === 'BDT', 400, 'Gateway currency does not match');
    const finalization = await recordPaidPayment(payment._id, validated);
    const invoice = await Invoice.findById(payment.invoiceId).select('_id').lean();
    if (finalization?.duplicateCharge) return res.redirect(303, clientRedirect('review', invoice?._id));
    return res.redirect(303, clientRedirect('success', invoice?._id));
  } catch (error) {
    const payment = await markGatewayFailure(payload, 'FAILED').catch(() => null);
    return res.redirect(303, clientRedirect('failed', payment?.invoiceId));
  }
}

export async function sslCommerzFail(req, res) {
  const payment = await markGatewayFailure({ ...(req.body || {}), ...(req.query || {}) }, 'FAILED').catch(() => null);
  return res.redirect(303, clientRedirect('failed', payment?.invoiceId));
}

export async function sslCommerzCancel(req, res) {
  const payment = await markGatewayFailure({ ...(req.body || {}), ...(req.query || {}) }, 'CANCELLED').catch(() => null);
  return res.redirect(303, clientRedirect('cancelled', payment?.invoiceId));
}

export async function sslCommerzIpn(req, res) {
  const payload = { ...(req.body || {}), ...(req.query || {}) };
  try {
    const payment = await Payment.findOne({ transactionId: String(payload.tran_id || ''), method: 'SSLCOMMERZ' });
    if (!payment) return res.status(404).json({ error: 'Payment transaction not found' });
    const validated = await validateSslCommerzTransaction(payload);
    check(String(validated.tran_id) === payment.transactionId, 400, 'Transaction reference mismatch');
    check(isValidTaka(Number(validated.amount)) && takaToUnits(Number(validated.amount)) === takaToUnits(payment.amountTaka), 400, 'Payment amount mismatch');
    check(String(validated.currency || '').toUpperCase() === 'BDT', 400, 'Payment currency mismatch');
    const finalization = await recordPaidPayment(payment._id, validated);
    return res.json({ ok: true, duplicateCharge: Boolean(finalization?.duplicateCharge) });
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message || 'IPN validation failed' });
  }
}
