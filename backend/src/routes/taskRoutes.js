import express from 'express';
import {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  submitTask,
  approveTask,
  requestRevision,
  deleteTask,
  addDoubt,
  answerDoubt,
} from '../controllers/taskController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Task CRUD
router.get('/', getAllTasks);
router.get('/:id', getTaskById);
router.post('/', createTask);
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

// Task workflow actions
router.post('/:id/submit', submitTask);
router.post('/:id/approve', approveTask);
router.post('/:id/revision', requestRevision);

// Doubts
router.post('/:id/doubts', addDoubt);
router.put('/:id/doubts/:doubtId', answerDoubt);

export default router;
