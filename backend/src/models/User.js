import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    // User identification
    userId: {
      type: String,
      required: true,
      unique: true,
      default: () => `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    // Role and position
    role_id: {
      type: Number,
      required: true,
      ref: 'Role',
    },
    role_name: {
      type: String,
      required: true,
    },
    position_id: {
      type: Number,
      required: true,
      ref: 'Position',
    },
    position_name: {
      type: String,
      required: true,
    },

    // Status and permissions
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'deleted'],
      default: 'active',
    },
    assigned_category_ids: [{
      type: String,
    }],
    permissions: [{
      type: String,
    }],

    // Custom fields
    customFields: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
    },

    // Metadata
    created_by: {
      type: String,
      default: 'system',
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

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to get user without sensitive data
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.password;
  delete user.__v;
  return user;
};

// Static method to find by username or email
userSchema.statics.findByCredentials = async function (username, password) {
  const user = await this.findOne({
    $or: [{ username }, { email: username }],
    status: 'active',
  });

  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }

  return user;
};

const User = mongoose.model('User', userSchema);

export default User;
