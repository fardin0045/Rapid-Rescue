import { Router } from 'express';
import { auth, roles } from '../middleware/auth.js';
import {
  getMyDriver,
  updateMyGps,
  updateMyAvailability,
  getMyAssignments,
  getMyOffers,
  respondToOffer,
  advanceAssignment,
} from '../controllers/driverController.js';

import { driverTripRoute, driverNearbyHospitals, selectTripHospital } from '../controllers/tripNavigationController.js';

const router = Router();
router.use(auth, roles('driver'));
router.get('/me', getMyDriver);
router.post('/me/location', updateMyGps);
router.patch('/me/availability', updateMyAvailability);
router.get('/me/assignments', getMyAssignments);
router.get('/me/offers', getMyOffers);
router.post('/me/offers/:offerId/:decision', respondToOffer);
router.patch('/me/assignments/:assignmentId/status', advanceAssignment);
router.get('/me/assignments/:assignmentId/route', driverTripRoute);
router.get('/me/assignments/:assignmentId/hospitals', driverNearbyHospitals);
router.patch('/me/assignments/:assignmentId/hospital', selectTripHospital);
export default router;
