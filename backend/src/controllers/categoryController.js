import Category from '../models/Category.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

/**
 * Get all categories
 * GET /api/categories
 */
export const getAllCategories = async (req, res) => {
  try {
    const { parentId, status } = req.query;

    const filter = {};
    if (parentId !== undefined) {
      filter.parentId = parentId === 'null' ? null : parentId;
    }
    if (status) filter.status = status;

    const categories = await Category.find(filter).sort({ order: 1, name: 1 });

    return sendSuccess(res, { categories, count: categories.length });
  } catch (error) {
    console.error('Get all categories error:', error);
    return sendError(res, 'Failed to fetch categories', 500);
  }
};

/**
 * Get category by ID
 * GET /api/categories/:id
 */
export const getCategoryById = async (req, res) => {
  try {
    const category = await Category.findOne({ categoryId: req.params.id });

    if (!category) {
      return sendNotFound(res, 'Category');
    }

    return sendSuccess(res, { category });
  } catch (error) {
    console.error('Get category by ID error:', error);
    return sendError(res, 'Failed to fetch category', 500);
  }
};

/**
 * Create new category
 * POST /api/categories
 */
export const createCategory = async (req, res) => {
  try {
    const {
      name,
      description,
      parentId,
      path,
      level,
      icon,
      color,
      order,
      workflowId,
      status,
    } = req.body;

    if (!name) {
      return sendError(res, 'Category name is required', 400);
    }

    const category = new Category({
      name,
      description,
      parentId,
      path,
      level: level || 0,
      icon,
      color,
      order,
      workflowId,
      status: status || 'active',
      created_by: req.user.userId,
    });

    await category.save();

    return sendSuccess(res, { category }, 'Category created successfully', 201);
  } catch (error) {
    console.error('Create category error:', error);
    return sendError(res, 'Failed to create category', 500);
  }
};

/**
 * Update category
 * PUT /api/categories/:id
 */
export const updateCategory = async (req, res) => {
  try {
    const category = await Category.findOne({ categoryId: req.params.id });

    if (!category) {
      return sendNotFound(res, 'Category');
    }

    const allowedUpdates = [
      'name',
      'description',
      'parentId',
      'path',
      'level',
      'icon',
      'color',
      'order',
      'workflowId',
      'status',
    ];

    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        category[key] = req.body[key];
      }
    });

    category.updated_by = req.user.userId;
    await category.save();

    return sendSuccess(res, { category }, 'Category updated successfully');
  } catch (error) {
    console.error('Update category error:', error);
    return sendError(res, 'Failed to update category', 500);
  }
};

/**
 * Delete category
 * DELETE /api/categories/:id
 */
export const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findOne({ categoryId: req.params.id });

    if (!category) {
      return sendNotFound(res, 'Category');
    }

    // Check if category has children
    const hasChildren = await Category.exists({ parentId: category.categoryId });

    if (hasChildren) {
      return sendError(
        res,
        'Cannot delete category with subcategories. Delete children first.',
        400
      );
    }

    // Soft delete
    category.status = 'archived';
    await category.save();

    // Or hard delete:
    // await Category.deleteOne({ categoryId: req.params.id });

    return sendSuccess(res, null, 'Category deleted successfully');
  } catch (error) {
    console.error('Delete category error:', error);
    return sendError(res, 'Failed to delete category', 500);
  }
};

/**
 * Get category tree/hierarchy
 * GET /api/categories/tree
 */
export const getCategoryTree = async (req, res) => {
  try {
    const categories = await Category.find({ status: 'active' }).sort({
      order: 1,
      name: 1,
    });

    // Build tree structure
    const categoryMap = {};
    const tree = [];

    // First pass: create map
    categories.forEach(cat => {
      categoryMap[cat.categoryId] = {
        ...cat.toObject(),
        children: [],
      };
    });

    // Second pass: build tree
    categories.forEach(cat => {
      if (cat.parentId && categoryMap[cat.parentId]) {
        categoryMap[cat.parentId].children.push(categoryMap[cat.categoryId]);
      } else {
        tree.push(categoryMap[cat.categoryId]);
      }
    });

    return sendSuccess(res, { tree, flat: categories });
  } catch (error) {
    console.error('Get category tree error:', error);
    return sendError(res, 'Failed to fetch category tree', 500);
  }
};
