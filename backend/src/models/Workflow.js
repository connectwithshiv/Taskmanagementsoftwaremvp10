import mongoose from 'mongoose';

const workflowStageSchema = new mongoose.Schema({
  stageId: String,
  name: String,
  description: String,
  order: Number,
  required: {
    type: Boolean,
    default: true,
  },
  checklist: [{
    id: String,
    title: String,
    description: String,
    required: Boolean,
  }],
  worksheet: {
    type: mongoose.Schema.Types.Mixed,
  },
}, { _id: false });

const workflowSchema = new mongoose.Schema(
  {
    // Workflow identification
    workflowId: {
      type: String,
      required: true,
      unique: true,
      default: () => `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },

    // Associated category
    categoryId: {
      type: String,
      ref: 'Category',
    },

    // Workflow stages
    stages: [workflowStageSchema],

    // Configuration
    isActive: {
      type: Boolean,
      default: true,
    },
    requiresApproval: {
      type: Boolean,
      default: true,
    },

    // Task count tracking
    taskCount: {
      type: Number,
      default: 0,
    },

    // Metadata
    created_by: {
      type: String,
      required: true,
    },
    updated_by: {
      type: String,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Indexes
workflowSchema.index({ categoryId: 1 });
workflowSchema.index({ isActive: 1 });

const Workflow = mongoose.model('Workflow', workflowSchema);

export default Workflow;
