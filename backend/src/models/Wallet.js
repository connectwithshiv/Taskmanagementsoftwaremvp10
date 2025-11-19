import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  transactionId: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['earning', 'withdrawal', 'adjustment', 'bonus', 'deduction'],
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  taskId: {
    type: String,
    ref: 'Task',
  },
  description: {
    type: String,
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'completed',
  },
  date: {
    type: Date,
    default: Date.now,
  },
  processedBy: {
    type: String,
  },
}, { _id: false });

const withdrawalSchema = new mongoose.Schema({
  withdrawalId: {
    type: String,
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  requestedAt: {
    type: Date,
    default: Date.now,
  },
  processedAt: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending',
  },
  paymentMethod: {
    type: String,
  },
  paymentDetails: {
    type: mongoose.Schema.Types.Mixed,
  },
  notes: {
    type: String,
  },
  processedBy: {
    type: String,
  },
}, { _id: false });

const walletSchema = new mongoose.Schema(
  {
    // User reference
    userId: {
      type: String,
      required: true,
      unique: true,
      ref: 'User',
    },

    // Balance
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalEarnings: {
      type: Number,
      default: 0,
    },
    totalWithdrawals: {
      type: Number,
      default: 0,
    },
    pendingEarnings: {
      type: Number,
      default: 0,
    },

    // Transactions
    transactions: [transactionSchema],

    // Withdrawals
    withdrawals: [withdrawalSchema],

    // Metadata
    lastTransactionAt: {
      type: Date,
    },
    lastWithdrawalAt: {
      type: Date,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Indexes
walletSchema.index({ userId: 1 });
walletSchema.index({ 'transactions.date': -1 });
walletSchema.index({ 'withdrawals.status': 1 });

// Method to add earnings
walletSchema.methods.addEarnings = function (amount, taskId, description, processedBy) {
  const transaction = {
    transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type: 'earning',
    amount,
    taskId,
    description,
    status: 'completed',
    date: new Date(),
    processedBy,
  };

  this.transactions.push(transaction);
  this.balance += amount;
  this.totalEarnings += amount;
  this.lastTransactionAt = new Date();

  return transaction;
};

// Method to process withdrawal
walletSchema.methods.requestWithdrawal = function (amount, paymentMethod, paymentDetails) {
  if (amount > this.balance) {
    throw new Error('Insufficient balance');
  }

  const withdrawal = {
    withdrawalId: `wdr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    amount,
    requestedAt: new Date(),
    status: 'pending',
    paymentMethod,
    paymentDetails,
  };

  this.withdrawals.push(withdrawal);
  this.lastWithdrawalAt = new Date();

  return withdrawal;
};

const Wallet = mongoose.model('Wallet', walletSchema);

export default Wallet;
