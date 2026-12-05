import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import {
  getMyInvoice, chooseCashPayment, startOnlinePayment, confirmCashCollected,
} from '../controllers/paymentController.js';

const router = Router();
router.get('/invoices/:invoiceId', auth, roles('reporter'), getMyInvoice);
router.post('/invoices/:invoiceId/cash', auth, roles('reporter'), chooseCashPayment);
router.post('/invoices/:invoiceId/online', auth, roles('reporter'), startOnlinePayment);
router.post('/payments/:paymentId/cash-collected', auth, roles('driver'), confirmCashCollected);
export default router;
