import express from 'express';
import {
  login,
  register,
  getCurrentUser,
  logout,
  verifyToken,
} from '../controllers/authController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/login', login);
router.post('/register', optionalAuth, register); // optionalAuth allows both authenticated and unauthenticated registration

// Protected routes
router.get('/me', authenticate, getCurrentUser);
router.post('/logout', authenticate, logout);
router.get('/verify', authenticate, verifyToken);

export default router;
