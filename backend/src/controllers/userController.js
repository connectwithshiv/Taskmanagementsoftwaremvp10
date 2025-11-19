import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import Role from '../models/Role.js';
import Position from '../models/Position.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

/**
 * Get all users
 * GET /api/users
 */
export const getAllUsers = async (req, res) => {
  try {
    const { role_id, status, limit = 100, skip = 0 } = req.query;

    const filter = {};
    if (role_id) filter.role_id = parseInt(role_id);
    if (status) filter.status = status;

    const users = await User.find(filter)
      .select('-password')
      .sort({ created_at: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    return sendSuccess(res, { users, count: users.length });
  } catch (error) {
    console.error('Get all users error:', error);
    return sendError(res, 'Failed to fetch users', 500);
  }
};

/**
 * Get user by ID
 * GET /api/users/:id
 */
export const getUserById = async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.id }).select('-password');

    if (!user) {
      return sendNotFound(res, 'User');
    }

    return sendSuccess(res, { user });
  } catch (error) {
    console.error('Get user by ID error:', error);
    return sendError(res, 'Failed to fetch user', 500);
  }
};

/**
 * Update user
 * PUT /api/users/:id
 */
export const updateUser = async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.id });

    if (!user) {
      return sendNotFound(res, 'User');
    }

    // Only admin or the user themselves can update
    if (req.user.role_id !== 1 && req.user.userId !== user.userId) {
      return sendError(res, 'Unauthorized to update this user', 403);
    }

    const allowedUpdates = [
      'name',
      'email',
      'role_id',
      'role_name',
      'position_id',
      'position_name',
      'status',
      'assigned_category_ids',
      'permissions',
      'customFields',
    ];

    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        user[key] = req.body[key];
      }
    });

    user.updated_by = req.user.userId;
    await user.save();

    return sendSuccess(res, { user }, 'User updated successfully');
  } catch (error) {
    console.error('Update user error:', error);
    return sendError(res, 'Failed to update user', 500);
  }
};

/**
 * Delete user
 * DELETE /api/users/:id
 */
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.id });

    if (!user) {
      return sendNotFound(res, 'User');
    }

    // Only admin can delete
    if (req.user.role_id !== 1) {
      return sendError(res, 'Unauthorized to delete users', 403);
    }

    user.status = 'deleted';
    user.deleted_at = new Date();
    user.deleted_by = req.user.userId;
    await user.save();

    return sendSuccess(res, null, 'User deleted successfully');
  } catch (error) {
    console.error('Delete user error:', error);
    return sendError(res, 'Failed to delete user', 500);
  }
};

/**
 * Get all roles
 * GET /api/users/roles
 */
export const getAllRoles = async (req, res) => {
  try {
    const roles = await Role.find({ isActive: true }).sort({ role_id: 1 });
    return sendSuccess(res, { roles });
  } catch (error) {
    console.error('Get all roles error:', error);
    return sendError(res, 'Failed to fetch roles', 500);
  }
};

/**
 * Get all positions
 * GET /api/users/positions
 */
export const getAllPositions = async (req, res) => {
  try {
    const positions = await Position.find({ isActive: true }).sort({ position_id: 1 });
    return sendSuccess(res, { positions });
  } catch (error) {
    console.error('Get all positions error:', error);
    return sendError(res, 'Failed to fetch positions', 500);
  }
};
