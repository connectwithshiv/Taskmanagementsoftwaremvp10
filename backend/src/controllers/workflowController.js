import Workflow from '../models/Workflow.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

/**
 * Get all workflows
 * GET /api/workflows
 */
export const getAllWorkflows = async (req, res) => {
  try {
    const { categoryId, isActive } = req.query;

    const filter = {};
    if (categoryId) filter.categoryId = categoryId;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const workflows = await Workflow.find(filter).sort({ created_at: -1 });

    return sendSuccess(res, { workflows, count: workflows.length });
  } catch (error) {
    console.error('Get all workflows error:', error);
    return sendError(res, 'Failed to fetch workflows', 500);
  }
};

/**
 * Get workflow by ID
 * GET /api/workflows/:id
 */
export const getWorkflowById = async (req, res) => {
  try {
    const workflow = await Workflow.findOne({ workflowId: req.params.id });

    if (!workflow) {
      return sendNotFound(res, 'Workflow');
    }

    return sendSuccess(res, { workflow });
  } catch (error) {
    console.error('Get workflow by ID error:', error);
    return sendError(res, 'Failed to fetch workflow', 500);
  }
};

/**
 * Create new workflow
 * POST /api/workflows
 */
export const createWorkflow = async (req, res) => {
  try {
    const {
      name,
      description,
      categoryId,
      stages,
      isActive,
      requiresApproval,
    } = req.body;

    if (!name) {
      return sendError(res, 'Workflow name is required', 400);
    }

    const workflow = new Workflow({
      name,
      description,
      categoryId,
      stages: stages || [],
      isActive: isActive !== undefined ? isActive : true,
      requiresApproval: requiresApproval !== undefined ? requiresApproval : true,
      created_by: req.user.userId,
    });

    await workflow.save();

    return sendSuccess(res, { workflow }, 'Workflow created successfully', 201);
  } catch (error) {
    console.error('Create workflow error:', error);
    return sendError(res, 'Failed to create workflow', 500);
  }
};

/**
 * Update workflow
 * PUT /api/workflows/:id
 */
export const updateWorkflow = async (req, res) => {
  try {
    const workflow = await Workflow.findOne({ workflowId: req.params.id });

    if (!workflow) {
      return sendNotFound(res, 'Workflow');
    }

    const allowedUpdates = [
      'name',
      'description',
      'categoryId',
      'stages',
      'isActive',
      'requiresApproval',
    ];

    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        workflow[key] = req.body[key];
      }
    });

    workflow.updated_by = req.user.userId;
    await workflow.save();

    return sendSuccess(res, { workflow }, 'Workflow updated successfully');
  } catch (error) {
    console.error('Update workflow error:', error);
    return sendError(res, 'Failed to update workflow', 500);
  }
};

/**
 * Delete workflow
 * DELETE /api/workflows/:id
 */
export const deleteWorkflow = async (req, res) => {
  try {
    const workflow = await Workflow.findOne({ workflowId: req.params.id });

    if (!workflow) {
      return sendNotFound(res, 'Workflow');
    }

    await Workflow.deleteOne({ workflowId: req.params.id });

    return sendSuccess(res, null, 'Workflow deleted successfully');
  } catch (error) {
    console.error('Delete workflow error:', error);
    return sendError(res, 'Failed to delete workflow', 500);
  }
};
