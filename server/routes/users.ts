import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import routeManager from './route-manager.js';
import config from '../config/main-app-config.js';
import { requireAuth } from '../src/authentication/tokens.js';
import registerUser from '../src/user/registration.js';
import loginUser from '../src/user/login.js';
import getUser from '../src/user/get.js';
import resetPassword from '../src/user/reset-password.js';
import changePassword from '../src/user/change-password.js';

const router = Router();

/** Brute-force protection for the credential endpoints (per client IP). */
const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => !config.rateLimit.enabled,
  message: { message: 'Too many attempts, please try again later.' }
});

router.post('/register', authLimiter, routeManager(registerUser));
router.post('/login', authLimiter, routeManager(loginUser));
router.post('/reset-password', authLimiter, routeManager(resetPassword));
router.post('/change-password', authLimiter, routeManager(changePassword));

router.get('/tokenCheck', requireAuth, (req, res) => {
  res.json({ userId: req.credentials?._id });
});
router.get('/:id', requireAuth, routeManager(getUser));

export default router;
