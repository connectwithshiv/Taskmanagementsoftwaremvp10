import express from 'express';
import {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryTree,
} from '../controllers/categoryController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Category tree (before /:id to avoid conflict)
router.get('/tree', getCategoryTree);

// Category CRUD
router.get('/', getAllCategories);
router.get('/:id', getCategoryById);
router.post('/', requireRole(1), createCategory); // Only admin
router.put('/:id', requireRole(1), updateCategory); // Only admin
router.delete('/:id', requireRole(1), deleteCategory); // Only admin

export default router;
