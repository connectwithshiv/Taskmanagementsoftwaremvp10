import Task from '../models/Task.js';
import Wallet from '../models/Wallet.js';
import Workflow from '../models/Workflow.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

/**
 * Get all tasks
 * GET /api/tasks
 */
export const getAllTasks = async (req, res) => {
  try {
    const {
      assignedTo,
      checkerId,
      status,
      categoryId,
      priority,
      limit = 100,
      skip = 0,
    } = req.query;

    const filter = {};

    if (assignedTo) filter.assignedTo = assignedTo;
    if (checkerId) filter.checkerId = checkerId;
    if (status) filter.status = status;
    if (categoryId) filter.categoryId = categoryId;
    if (priority) filter.priority = priority;

    // Non-admin users can only see their own tasks or tasks they need to review
    if (req.user.role_id !== 1) {
      filter.$or = [
        { assignedTo: req.user.userId },
        { checkerId: req.user.userId },
        { teamLeaderId: req.user.userId },
      ];
    }

    const tasks = await Task.find(filter)
      .sort({ created_at: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    return sendSuccess(res, { tasks, count: tasks.length });
  } catch (error) {
    console.error('Get all tasks error:', error);
    return sendError(res, 'Failed to fetch tasks', 500);
  }
};

/**
 * Get task by ID
 * GET /api/tasks/:id
 */
export const getTaskById = async (req, res) => {
  try {
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    // Check permissions
    if (
      req.user.role_id !== 1 &&
      task.assignedTo !== req.user.userId &&
      task.checkerId !== req.user.userId &&
      task.teamLeaderId !== req.user.userId
    ) {
      return sendError(res, 'Unauthorized access to this task', 403);
    }

    return sendSuccess(res, { task });
  } catch (error) {
    console.error('Get task by ID error:', error);
    return sendError(res, 'Failed to fetch task', 500);
  }
};

/**
 * Create new task
 * POST /api/tasks
 */
export const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      categoryId,
      categoryPath,
      assignedTo,
      assignedToName,
      checkerId,
      checkerName,
      teamLeaderId,
      teamLeaderName,
      priority,
      status,
      dueDate,
      startDate,
      estimatedHours,
      workflowId,
    } = req.body;

    // Validate required fields
    if (!title || !categoryId || !assignedTo || !assignedToName) {
      return sendError(res, 'Missing required fields', 400);
    }

    const task = new Task({
      title,
      description,
      categoryId,
      categoryPath,
      assignedTo,
      assignedToName,
      checkerId,
      checkerName,
      teamLeaderId,
      teamLeaderName,
      priority: priority || 'medium',
      status: status || 'pending',
      dueDate,
      startDate,
      estimatedHours,
      workflowId,
      created_by: req.user.userId,
    });

    await task.save();

    // Update workflow task count if workflowId provided
    if (workflowId) {
      await Workflow.findOneAndUpdate(
        { workflowId },
        { $inc: { taskCount: 1 } }
      );
    }

    return sendSuccess(res, { task }, 'Task created successfully', 201);
  } catch (error) {
    console.error('Create task error:', error);
    return sendError(res, 'Failed to create task', 500);
  }
};

/**
 * Update task
 * PUT /api/tasks/:id
 */
export const updateTask = async (req, res) => {
  try {
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    // Check permissions
    if (
      req.user.role_id !== 1 &&
      task.assignedTo !== req.user.userId &&
      task.checkerId !== req.user.userId &&
      task.teamLeaderId !== req.user.userId
    ) {
      return sendError(res, 'Unauthorized to update this task', 403);
    }

    // Update allowed fields
    const allowedUpdates = [
      'title',
      'description',
      'priority',
      'status',
      'dueDate',
      'startDate',
      'completedDate',
      'estimatedHours',
      'actualHours',
      'currentStage',
      'worksheetData',
      'checklistProgress',
      'revisionComments',
      'earnings',
      'paymentStatus',
      'tags',
    ];

    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        task[key] = req.body[key];
      }
    });

    task.updated_by = req.user.userId;

    await task.save();

    return sendSuccess(res, { task }, 'Task updated successfully');
  } catch (error) {
    console.error('Update task error:', error);
    return sendError(res, 'Failed to update task', 500);
  }
};

/**
 * Submit task for review
 * POST /api/tasks/:id/submit
 */
export const submitTask = async (req, res) => {
  try {
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    if (task.assignedTo !== req.user.userId) {
      return sendError(res, 'Only the assigned user can submit this task', 403);
    }

    task.status = 'submitted';
    task.submittedDate = new Date();
    task.updated_by = req.user.userId;

    await task.save();

    return sendSuccess(res, { task }, 'Task submitted for review');
  } catch (error) {
    console.error('Submit task error:', error);
    return sendError(res, 'Failed to submit task', 500);
  }
};

/**
 * Approve task (Checker)
 * POST /api/tasks/:id/approve
 */
export const approveTask = async (req, res) => {
  try {
    const { comments, earnings } = req.body;
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    // Check if user is checker
    if (task.checkerId !== req.user.userId && req.user.role_id !== 1) {
      return sendError(res, 'Only the assigned checker can approve this task', 403);
    }

    task.checkerReview = {
      status: 'approved',
      comments,
      reviewedAt: new Date(),
      reviewedBy: req.user.userId,
    };

    // Check if team leader review is required
    if (task.teamLeaderId) {
      task.status = 'initially-approved';
    } else {
      task.status = 'approved';
      task.approvedDate = new Date();

      // Add earnings to wallet if provided
      if (earnings && earnings > 0) {
        task.earnings = earnings;
        const wallet = await Wallet.findOne({ userId: task.assignedTo });
        if (wallet) {
          wallet.addEarnings(
            earnings,
            task.taskId,
            `Task: ${task.title}`,
            req.user.userId
          );
          await wallet.save();
        }
      }
    }

    task.updated_by = req.user.userId;
    await task.save();

    return sendSuccess(res, { task }, 'Task approved successfully');
  } catch (error) {
    console.error('Approve task error:', error);
    return sendError(res, 'Failed to approve task', 500);
  }
};

/**
 * Request revision for task
 * POST /api/tasks/:id/revision
 */
export const requestRevision = async (req, res) => {
  try {
    const { comments } = req.body;
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    // Check if user is checker or team leader
    if (
      task.checkerId !== req.user.userId &&
      task.teamLeaderId !== req.user.userId &&
      req.user.role_id !== 1
    ) {
      return sendError(res, 'Unauthorized to request revision', 403);
    }

    task.status = 'revision-required';
    task.revisionComments = comments;
    task.updated_by = req.user.userId;

    await task.save();

    return sendSuccess(res, { task }, 'Revision requested');
  } catch (error) {
    console.error('Request revision error:', error);
    return sendError(res, 'Failed to request revision', 500);
  }
};

/**
 * Delete task
 * DELETE /api/tasks/:id
 */
export const deleteTask = async (req, res) => {
  try {
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    // Only admin or task creator can delete
    if (req.user.role_id !== 1 && task.created_by !== req.user.userId) {
      return sendError(res, 'Unauthorized to delete this task', 403);
    }

    task.deleted_at = new Date();
    task.deleted_by = req.user.userId;
    await task.save();

    // Or permanently delete:
    // await Task.deleteOne({ taskId: req.params.id });

    return sendSuccess(res, null, 'Task deleted successfully');
  } catch (error) {
    console.error('Delete task error:', error);
    return sendError(res, 'Failed to delete task', 500);
  }
};

/**
 * Add doubt to task
 * POST /api/tasks/:id/doubts
 */
export const addDoubt = async (req, res) => {
  try {
    const { question } = req.body;
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    if (task.assignedTo !== req.user.userId) {
      return sendError(res, 'Only the assigned user can add doubts', 403);
    }

    const doubt = {
      id: `doubt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      question,
      askedBy: req.user.userId,
      askedAt: new Date(),
      status: 'pending',
    };

    task.doubts.push(doubt);
    task.status = 'on-hold-doubt';
    task.updated_by = req.user.userId;

    await task.save();

    return sendSuccess(res, { doubt, task }, 'Doubt added successfully');
  } catch (error) {
    console.error('Add doubt error:', error);
    return sendError(res, 'Failed to add doubt', 500);
  }
};

/**
 * Answer doubt
 * PUT /api/tasks/:id/doubts/:doubtId
 */
export const answerDoubt = async (req, res) => {
  try {
    const { answer } = req.body;
    const task = await Task.findOne({ taskId: req.params.id });

    if (!task) {
      return sendNotFound(res, 'Task');
    }

    const doubt = task.doubts.find(d => d.id === req.params.doubtId);

    if (!doubt) {
      return sendNotFound(res, 'Doubt');
    }

    doubt.answer = answer;
    doubt.answeredBy = req.user.userId;
    doubt.answeredAt = new Date();
    doubt.status = 'answered';

    // Check if all doubts are answered
    const allAnswered = task.doubts.every(d => d.status === 'answered');
    if (allAnswered) {
      task.status = 'doubt-answered';
    }

    task.updated_by = req.user.userId;
    await task.save();

    return sendSuccess(res, { doubt, task }, 'Doubt answered successfully');
  } catch (error) {
    console.error('Answer doubt error:', error);
    return sendError(res, 'Failed to answer doubt', 500);
  }
};
