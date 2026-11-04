const categoryService = require('../services/category.service');
const { successResponse, createdResponse } = require('../utils/apiResponse');

class CategoryController {
  async getAll(req, res, next) {
    try {
      const categories = await categoryService.getAll();
      return successResponse(res, categories, 'Categories retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const category = await categoryService.getById(req.params.id);
      return successResponse(res, category, 'Category retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const { code, name } = req.body;
      const category = await categoryService.create({ code, name });
      return createdResponse(res, category, 'Category created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const { code, name } = req.body;
      const updatedCategory = await categoryService.update(req.params.id, { code, name });
      return successResponse(res, updatedCategory, 'Category updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      await categoryService.delete(req.params.id);
      return successResponse(res, null, 'Category deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CategoryController();
