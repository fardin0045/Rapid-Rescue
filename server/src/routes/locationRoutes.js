import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { gpsLimiter } from '../middleware/rateLimiters.js';
import { updateMyLocation } from '../controllers/locationController.js';

const router = Router();
router.post('/me/location', auth, gpsLimiter, updateMyLocation);
export default router;
