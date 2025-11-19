import express from 'express';
import {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  getAllRoles,
  getAllPositions,
} from '../controllers/userController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Roles and positions (accessible to all authenticated users)
router.get('/roles', getAllRoles);
router.get('/positions', getAllPositions);

// User CRUD
router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.put('/:id', updateUser);
router.delete('/:id', requireRole(1), deleteUser); // Only admin

export default router;
