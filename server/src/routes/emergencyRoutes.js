import { Router } from 'express';
import mongoose from 'mongoose';
import { auth, roles } from '../middleware/auth.js';
import { sosLimiter } from '../middleware/rateLimiters.js';
import { myEmergencies, createEmergency, getEmergency, updateEmergencyDetails, cancelEmergency, hospitalsBeforeSos, previewHospitalRoute } from '../controllers/emergencyController.js';

import { reporterTripRoute, reporterNearbyHospitals } from '../controllers/tripNavigationController.js';

const router = Router();
router.use(auth, roles('reporter'));
router.param('incidentId', (req, res, next, value) => {
  if (!mongoose.isValidObjectId(value)) return res.status(400).json({ error: 'Invalid incident ID' });
  next();
});
// Place /my before /:incidentId.
router.get('/my', myEmergencies);
router.get('/nearby-hospitals', hospitalsBeforeSos);
router.get('/hospital-route-preview', previewHospitalRoute);
router.post('/', sosLimiter, createEmergency);
router.get('/:incidentId', getEmergency);
router.get('/:incidentId/route', reporterTripRoute);
router.get('/:incidentId/hospitals', reporterNearbyHospitals);
router.patch('/:incidentId/details', updateEmergencyDetails);
router.post('/:incidentId/cancel', cancelEmergency);
export default router;
