import express from 'express';
import {
  getAllWorkflows,
  getWorkflowById,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
} from '../controllers/workflowController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Workflow CRUD
router.get('/', getAllWorkflows);
router.get('/:id', getWorkflowById);
router.post('/', requireRole(1), createWorkflow); // Only admin
router.put('/:id', requireRole(1), updateWorkflow); // Only admin
router.delete('/:id', requireRole(1), deleteWorkflow); // Only admin

export default router;
