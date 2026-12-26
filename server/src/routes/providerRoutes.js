import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import {
  getMyProvider,
  getMyOverview,
  updateMyProvider,
  getMyAmbulances,
  addMyAmbulance,
  changeAmbulanceStatus,
  getMyDrivers,
  addMyDriver,
  assignDriverAmbulance,
  getProviderAssignments,
  getMyFinance,
} from '../controllers/providerController.js';

import { submitCommission, listMyTransfers } from '../services/settlementService.js';
import { providerPayroll, createPayroll, recordSalaryPayment, setDriverSalary } from '../controllers/payrollController.js';

const router = Router();
router.use(auth, roles('provider'));
router.get('/me', getMyProvider);
router.patch('/me', updateMyProvider);
router.get('/me/overview', getMyOverview);
router.get('/me/ambulances', getMyAmbulances);
router.post('/me/ambulances', addMyAmbulance);
router.patch('/me/ambulances/:ambulanceId/status', changeAmbulanceStatus);
router.get('/me/drivers', getMyDrivers);
router.post('/me/drivers', addMyDriver);
router.patch('/me/drivers/:driverId/ambulance', assignDriverAmbulance);
router.get('/me/assignments', getProviderAssignments);
router.get('/me/finance', getMyFinance);
router.get('/me/settlements', listMyTransfers);
router.post('/me/settlements/commission', submitCommission);
router.get('/me/payroll', providerPayroll);
router.patch('/me/drivers/:driverId/salary', setDriverSalary);
router.post('/me/drivers/:driverId/payroll', createPayroll);
router.post('/me/drivers/:driverId/payroll/:month/payments', recordSalaryPayment);
export default router;
