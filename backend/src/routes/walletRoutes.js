import express from 'express';
import {
  getWalletByUserId,
  getWalletBalance,
  getWalletTransactions,
  requestWithdrawal,
  processWithdrawal,
  getPendingWithdrawals,
} from '../controllers/walletController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Admin routes (before specific routes to avoid conflicts)
router.get('/withdrawals/pending', requireRole(1), getPendingWithdrawals);

// Wallet routes
router.get('/:userId', getWalletByUserId);
router.get('/:userId/balance', getWalletBalance);
router.get('/:userId/transactions', getWalletTransactions);

// Withdrawal routes
router.post('/:userId/withdrawals', requestWithdrawal);
router.put('/:userId/withdrawals/:withdrawalId', requireRole(1), processWithdrawal);

export default router;
