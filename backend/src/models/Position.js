import mongoose from 'mongoose';

const positionSchema = new mongoose.Schema(
  {
    position_id: {
      type: Number,
      required: true,
      unique: true,
    },
    position_name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    level: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

const Position = mongoose.model('Position', positionSchema);

export default Position;
