import { Router } from 'express';
import { listAdminTransfers, reviewCommission, recordProviderPayout } from '../services/settlementService.js';
import { auth, roles } from '../middleware/auth.js';
import {
  getOverview,
  listProviders,
  updateProviderStatus,
  listDrivers,
  updateDriverStatus,
  listAmbulances,
  updateAmbulanceStatus,
  listEmergencies,
  listInvoices,
  issueReviewedInvoice,
  listPayments,
  listLedger,
  settleLedgerEntry,
  getPricing,
  updatePricing,
  getAuditLogs,
} from '../controllers/adminController.js';

const router = Router();
router.use(auth, roles('admin'));
router.get('/overview', getOverview);
router.get('/providers', listProviders);
router.patch('/providers/:providerId/status', updateProviderStatus);
router.get('/drivers', listDrivers);
router.patch('/drivers/:driverId/status', updateDriverStatus);
router.get('/ambulances', listAmbulances);
router.patch('/ambulances/:ambulanceId/status', updateAmbulanceStatus);
router.get('/emergencies', listEmergencies);
router.get('/invoices', listInvoices);
router.post('/invoices/:invoiceId/issue', issueReviewedInvoice);
router.get('/payments', listPayments);
router.get('/ledger', listLedger);
// Legacy instant-settle route retired: all settlements require verified payment records.
router.get('/settlements', listAdminTransfers);
router.post('/settlements/payouts', recordProviderPayout);
router.patch('/settlements/:transferId/review', reviewCommission);
router.get('/pricing', getPricing);
router.patch('/pricing/:ambulanceType', updatePricing);
router.get('/audit', getAuditLogs);
export default router;
