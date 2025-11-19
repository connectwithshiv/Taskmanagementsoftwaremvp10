import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    // Task identification
    taskId: {
      type: String,
      required: true,
      unique: true,
      default: () => `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },

    // Category information
    categoryId: {
      type: String,
      required: true,
      ref: 'Category',
    },
    categoryPath: {
      type: String,
      default: '',
    },

    // Assignment information
    assignedTo: {
      type: String,
      required: true,
      ref: 'User',
    },
    assignedToName: {
      type: String,
      required: true,
    },
    checkerId: {
      type: String,
      ref: 'User',
    },
    checkerName: {
      type: String,
    },
    teamLeaderId: {
      type: String,
      ref: 'User',
    },
    teamLeaderName: {
      type: String,
    },

    // Priority and status
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: [
        'pending',
        'in-progress',
        'completed',
        'cancelled',
        'on-hold-doubt',
        'doubt-answered',
        'submitted',
        'under-review',
        'approved',
        'revision-required',
        'initially-approved',
        'team-leader-review',
        'finally-approved',
      ],
      default: 'pending',
    },

    // Dates
    dueDate: {
      type: Date,
    },
    startDate: {
      type: Date,
    },
    completedDate: {
      type: Date,
    },
    submittedDate: {
      type: Date,
    },
    approvedDate: {
      type: Date,
    },

    // Time tracking
    estimatedHours: {
      type: Number,
    },
    actualHours: {
      type: Number,
    },

    // Workflow information
    workflowId: {
      type: String,
      ref: 'Workflow',
    },
    currentStage: {
      type: Number,
      default: 0,
    },
    worksheetData: {
      type: mongoose.Schema.Types.Mixed,
    },
    checklistProgress: {
      type: mongoose.Schema.Types.Mixed,
    },

    // Review and approval
    checkerReview: {
      status: String,
      comments: String,
      reviewedAt: Date,
      reviewedBy: String,
    },
    teamLeaderReview: {
      status: String,
      comments: String,
      reviewedAt: Date,
      reviewedBy: String,
    },
    revisionComments: {
      type: String,
    },

    // Earnings and payment
    earnings: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'processing'],
      default: 'pending',
    },

    // Tags and attachments
    tags: [{
      type: String,
    }],
    attachments: [{
      filename: String,
      url: String,
      uploadedAt: Date,
    }],

    // Doubts
    doubts: [{
      id: String,
      question: String,
      answer: String,
      askedBy: String,
      answeredBy: String,
      askedAt: Date,
      answeredAt: Date,
      status: String,
    }],

    // Metadata
    created_by: {
      type: String,
      required: true,
    },
    updated_by: {
      type: String,
    },
    deleted_at: {
      type: Date,
    },
    deleted_by: {
      type: String,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Indexes for better query performance
taskSchema.index({ assignedTo: 1, status: 1 });
taskSchema.index({ categoryId: 1 });
taskSchema.index({ checkerId: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ dueDate: 1 });

const Task = mongoose.model('Task', taskSchema);

export default Task;
