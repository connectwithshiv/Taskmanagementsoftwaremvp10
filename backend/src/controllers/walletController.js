import Wallet from '../models/Wallet.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

/**
 * Get wallet by user ID
 * GET /api/wallets/:userId
 */
export const getWalletByUserId = async (req, res) => {
  try {
    const { userId } = req.params;

    // Users can only access their own wallet unless they're admin
    if (req.user.role_id !== 1 && req.user.userId !== userId) {
      return sendError(res, 'Unauthorized to access this wallet', 403);
    }

    let wallet = await Wallet.findOne({ userId });

    // Create wallet if it doesn't exist
    if (!wallet) {
      wallet = new Wallet({ userId });
      await wallet.save();
    }

    return sendSuccess(res, { wallet });
  } catch (error) {
    console.error('Get wallet error:', error);
    return sendError(res, 'Failed to fetch wallet', 500);
  }
};

/**
 * Get wallet balance
 * GET /api/wallets/:userId/balance
 */
export const getWalletBalance = async (req, res) => {
  try {
    const { userId } = req.params;

    // Users can only access their own wallet unless they're admin
    if (req.user.role_id !== 1 && req.user.userId !== userId) {
      return sendError(res, 'Unauthorized to access this wallet', 403);
    }

    const wallet = await Wallet.findOne({ userId });

    if (!wallet) {
      return sendSuccess(res, {
        balance: 0,
        totalEarnings: 0,
        totalWithdrawals: 0,
        pendingEarnings: 0,
      });
    }

    return sendSuccess(res, {
      balance: wallet.balance,
      totalEarnings: wallet.totalEarnings,
      totalWithdrawals: wallet.totalWithdrawals,
      pendingEarnings: wallet.pendingEarnings,
    });
  } catch (error) {
    console.error('Get wallet balance error:', error);
    return sendError(res, 'Failed to fetch wallet balance', 500);
  }
};

/**
 * Get wallet transactions
 * GET /api/wallets/:userId/transactions
 */
export const getWalletTransactions = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, skip = 0, type } = req.query;

    // Users can only access their own wallet unless they're admin
    if (req.user.role_id !== 1 && req.user.userId !== userId) {
      return sendError(res, 'Unauthorized to access this wallet', 403);
    }

    const wallet = await Wallet.findOne({ userId });

    if (!wallet) {
      return sendSuccess(res, { transactions: [], count: 0 });
    }

    let transactions = wallet.transactions;

    // Filter by type if specified
    if (type) {
      transactions = transactions.filter(t => t.type === type);
    }

    // Sort by date descending
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Apply pagination
    const paginatedTransactions = transactions.slice(
      parseInt(skip),
      parseInt(skip) + parseInt(limit)
    );

    return sendSuccess(res, {
      transactions: paginatedTransactions,
      count: transactions.length,
    });
  } catch (error) {
    console.error('Get wallet transactions error:', error);
    return sendError(res, 'Failed to fetch transactions', 500);
  }
};

/**
 * Request withdrawal
 * POST /api/wallets/:userId/withdrawals
 */
export const requestWithdrawal = async (req, res) => {
  try {
    const { userId } = req.params;
    const { amount, paymentMethod, paymentDetails } = req.body;

    // Users can only withdraw from their own wallet
    if (req.user.userId !== userId) {
      return sendError(res, 'Unauthorized to make withdrawal from this wallet', 403);
    }

    if (!amount || amount <= 0) {
      return sendError(res, 'Invalid withdrawal amount', 400);
    }

    const wallet = await Wallet.findOne({ userId });

    if (!wallet) {
      return sendError(res, 'Wallet not found', 404);
    }

    if (wallet.balance < amount) {
      return sendError(res, 'Insufficient balance', 400);
    }

    // Create withdrawal request
    const withdrawal = wallet.requestWithdrawal(amount, paymentMethod, paymentDetails);
    await wallet.save();

    return sendSuccess(
      res,
      { withdrawal, wallet },
      'Withdrawal request submitted successfully',
      201
    );
  } catch (error) {
    console.error('Request withdrawal error:', error);
    return sendError(res, error.message || 'Failed to request withdrawal', 500);
  }
};

/**
 * Process withdrawal (Admin only)
 * PUT /api/wallets/:userId/withdrawals/:withdrawalId
 */
export const processWithdrawal = async (req, res) => {
  try {
    const { userId, withdrawalId } = req.params;
    const { status, notes } = req.body;

    // Only admin can process withdrawals
    if (req.user.role_id !== 1) {
      return sendError(res, 'Unauthorized to process withdrawals', 403);
    }

    const wallet = await Wallet.findOne({ userId });

    if (!wallet) {
      return sendNotFound(res, 'Wallet');
    }

    const withdrawal = wallet.withdrawals.find(w => w.withdrawalId === withdrawalId);

    if (!withdrawal) {
      return sendNotFound(res, 'Withdrawal');
    }

    if (withdrawal.status !== 'pending') {
      return sendError(res, 'Withdrawal has already been processed', 400);
    }

    withdrawal.status = status;
    withdrawal.notes = notes;
    withdrawal.processedAt = new Date();
    withdrawal.processedBy = req.user.userId;

    // If approved, deduct from balance and add to total withdrawals
    if (status === 'approved' || status === 'completed') {
      wallet.balance -= withdrawal.amount;
      wallet.totalWithdrawals += withdrawal.amount;

      // Add transaction record
      wallet.transactions.push({
        transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'withdrawal',
        amount: -withdrawal.amount,
        description: `Withdrawal: ${withdrawalId}`,
        status: 'completed',
        date: new Date(),
        processedBy: req.user.userId,
      });
    }

    await wallet.save();

    return sendSuccess(res, { withdrawal, wallet }, 'Withdrawal processed successfully');
  } catch (error) {
    console.error('Process withdrawal error:', error);
    return sendError(res, 'Failed to process withdrawal', 500);
  }
};

/**
 * Get all pending withdrawals (Admin only)
 * GET /api/wallets/withdrawals/pending
 */
export const getPendingWithdrawals = async (req, res) => {
  try {
    // Only admin can view all withdrawals
    if (req.user.role_id !== 1) {
      return sendError(res, 'Unauthorized', 403);
    }

    const wallets = await Wallet.find({
      'withdrawals.status': 'pending',
    });

    const pendingWithdrawals = [];

    wallets.forEach(wallet => {
      wallet.withdrawals.forEach(withdrawal => {
        if (withdrawal.status === 'pending') {
          pendingWithdrawals.push({
            ...withdrawal.toObject(),
            userId: wallet.userId,
          });
        }
      });
    });

    // Sort by requested date
    pendingWithdrawals.sort(
      (a, b) => new Date(a.requestedAt) - new Date(b.requestedAt)
    );

    return sendSuccess(res, {
      withdrawals: pendingWithdrawals,
      count: pendingWithdrawals.length,
    });
  } catch (error) {
    console.error('Get pending withdrawals error:', error);
    return sendError(res, 'Failed to fetch pending withdrawals', 500);
  }
};
