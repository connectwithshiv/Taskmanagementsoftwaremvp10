import jwt from 'jsonwebtoken';
import config from '../config/config.js';

/**
 * Generate JWT token for user
 * @param {Object} user - User object
 * @returns {String} JWT token
 */
export const generateToken = (user) => {
  const payload = {
    userId: user.userId,
    email: user.email,
    role_id: user.role_id,
    role_name: user.role_name,
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
};

/**
 * Verify JWT token
 * @param {String} token - JWT token
 * @returns {Object} Decoded payload
 */
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch (error) {
    throw new Error('Invalid token');
  }
};

/**
 * Decode JWT token without verification
 * @param {String} token - JWT token
 * @returns {Object} Decoded payload
 */
export const decodeToken = (token) => {
  return jwt.decode(token);
};

/**
 * Generate refresh token (longer expiry)
 * @param {Object} user - User object
 * @returns {String} JWT refresh token
 */
export const generateRefreshToken = (user) => {
  const payload = {
    userId: user.userId,
    type: 'refresh',
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: '30d',
  });
};
