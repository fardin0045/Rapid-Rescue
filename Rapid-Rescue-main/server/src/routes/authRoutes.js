import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { register, login, logout, me } from '../controllers/authController.js';

const router = Router();
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.get('/me', auth, me);
export default router;
