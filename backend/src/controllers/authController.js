import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { generateToken } from '../utils/jwt.js';
import { sendSuccess, sendError, sendValidationError } from '../utils/response.js';

/**
 * Login user
 * POST /api/auth/login
 */
export const login = async (req, res) => {
  try {
    const { username, password, rememberMe } = req.body;

    // Validate input
    if (!username || !password) {
      return sendValidationError(res, {
        username: !username ? 'Username or email is required' : undefined,
        password: !password ? 'Password is required' : undefined,
      });
    }

    // Find user and verify password
    const user = await User.findByCredentials(username, password);

    // Generate token
    const token = generateToken(user);

    // Return user data and token
    return sendSuccess(
      res,
      {
        user: {
          id: user.userId,
          userId: user.userId,
          username: user.username,
          name: user.name,
          email: user.email,
          role_id: user.role_id,
          role_name: user.role_name,
          position_id: user.position_id,
          position_name: user.position_name,
          status: user.status,
          assigned_category_ids: user.assigned_category_ids,
          permissions: user.permissions,
        },
        token,
        rememberMe: rememberMe || false,
      },
      'Login successful'
    );
  } catch (error) {
    console.error('Login error:', error);

    if (error.message === 'Invalid credentials') {
      return sendError(res, 'Invalid username/email or password', 401);
    }

    return sendError(res, 'Login failed', 500);
  }
};

/**
 * Register new user
 * POST /api/auth/register
 */
export const register = async (req, res) => {
  try {
    const {
      username,
      password,
      name,
      email,
      role_id,
      role_name,
      position_id,
      position_name,
      assigned_category_ids,
      permissions,
    } = req.body;

    // Validate required fields
    if (!username || !password || !name || !email || !role_id || !position_id) {
      return sendValidationError(res, {
        username: !username ? 'Username is required' : undefined,
        password: !password ? 'Password is required' : undefined,
        name: !name ? 'Name is required' : undefined,
        email: !email ? 'Email is required' : undefined,
        role_id: !role_id ? 'Role is required' : undefined,
        position_id: !position_id ? 'Position is required' : undefined,
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existingUser) {
      return sendError(
        res,
        existingUser.username === username
          ? 'Username already exists'
          : 'Email already exists',
        400
      );
    }

    // Create new user
    const user = new User({
      username,
      password,
      name,
      email,
      role_id,
      role_name,
      position_id,
      position_name,
      assigned_category_ids: assigned_category_ids || [],
      permissions: permissions || [],
      status: 'active',
      created_by: req.user ? req.user.userId : 'system',
    });

    await user.save();

    // Create wallet for user
    const wallet = new Wallet({
      userId: user.userId,
    });
    await wallet.save();

    // Generate token
    const token = generateToken(user);

    return sendSuccess(
      res,
      {
        user: {
          id: user.userId,
          userId: user.userId,
          username: user.username,
          name: user.name,
          email: user.email,
          role_id: user.role_id,
          role_name: user.role_name,
          position_id: user.position_id,
          position_name: user.position_name,
          status: user.status,
          assigned_category_ids: user.assigned_category_ids,
          permissions: user.permissions,
        },
        token,
      },
      'User registered successfully',
      201
    );
  } catch (error) {
    console.error('Registration error:', error);
    return sendError(res, 'Registration failed', 500);
  }
};

/**
 * Get current user
 * GET /api/auth/me
 */
export const getCurrentUser = async (req, res) => {
  try {
    return sendSuccess(
      res,
      {
        user: {
          id: req.user.userId,
          userId: req.user.userId,
          username: req.user.username,
          name: req.user.name,
          email: req.user.email,
          role_id: req.user.role_id,
          role_name: req.user.role_name,
          position_id: req.user.position_id,
          position_name: req.user.position_name,
          status: req.user.status,
          assigned_category_ids: req.user.assigned_category_ids,
          permissions: req.user.permissions,
        },
      },
      'User data retrieved'
    );
  } catch (error) {
    console.error('Get current user error:', error);
    return sendError(res, 'Failed to get user data', 500);
  }
};

/**
 * Logout user
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  try {
    // In a stateless JWT system, logout is handled client-side
    // But we can add token blacklisting here if needed
    return sendSuccess(res, null, 'Logout successful');
  } catch (error) {
    console.error('Logout error:', error);
    return sendError(res, 'Logout failed', 500);
  }
};

/**
 * Verify token
 * GET /api/auth/verify
 */
export const verifyToken = async (req, res) => {
  try {
    // If we reach here, the authenticate middleware has already verified the token
    return sendSuccess(res, { valid: true }, 'Token is valid');
  } catch (error) {
    console.error('Verify token error:', error);
    return sendError(res, 'Token verification failed', 500);
  }
};
