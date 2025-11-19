import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    // Category identification
    categoryId: {
      type: String,
      required: true,
      unique: true,
      default: () => `cat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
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

    // Hierarchy
    parentId: {
      type: String,
      ref: 'Category',
      default: null,
    },
    path: {
      type: String,
      default: '',
    },
    level: {
      type: Number,
      default: 0,
    },

    // Category configuration
    icon: {
      type: String,
      default: 'folder',
    },
    color: {
      type: String,
      default: '#3b82f6',
    },
    order: {
      type: Number,
      default: 0,
    },

    // Workflow association
    workflowId: {
      type: String,
      ref: 'Workflow',
    },

    // Status
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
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
categorySchema.index({ parentId: 1 });
categorySchema.index({ status: 1 });
categorySchema.index({ workflowId: 1 });

const Category = mongoose.model('Category', categorySchema);

export default Category;
