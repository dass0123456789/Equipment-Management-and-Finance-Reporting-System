const registerService = require('../services/register.service');
const { successResponse } = require('../utils/apiResponse');

/**
 * Register Layout Controller — จัดการโครงเล่มทะเบียน (เฉพาะ ADMIN / ASSET_MANAGER)
 */
class RegisterController {
  async listGroups(req, res, next) {
    try {
      const groups = await registerService.listGroups({ part: req.query.part });
      return successResponse(res, groups, 'Register groups retrieved successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async getGroupPages(req, res, next) {
    try {
      const data = await registerService.getGroupPages(req.params.id);
      return successResponse(res, data, 'Register group pages retrieved successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async getGroupSlots(req, res, next) {
    try {
      const data = await registerService.getGroupPageSlots(req.params.id);
      return successResponse(res, data, 'Register group page slots retrieved successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async createGroup(req, res, next) {
    try {
      const group = await registerService.createGroup(req.body || {});
      return successResponse(res, group, 'Register group created successfully', 201);
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async updateGroup(req, res, next) {
    try {
      const group = await registerService.updateGroup(req.params.id, req.body || {});
      return successResponse(res, group, 'Register group updated successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async deleteGroup(req, res, next) {
    try {
      const data = await registerService.deleteGroup(req.params.id);
      return successResponse(res, data, 'Register group deleted successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async updatePlacement(req, res, next) {
    try {
      const placement = await registerService.updatePlacement(req.params.id, req.body || {});
      return successResponse(res, placement, 'Register placement updated successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async insertPage(req, res, next) {
    try {
      const result = await registerService.insertPage(req.params.id, req.body || {});
      return successResponse(res, result, 'Page inserted successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async getUnplaced(req, res, next) {
    try {
      const assets = await registerService.getUnplacedAssets();
      return successResponse(res, assets, 'Unplaced assets retrieved successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async deletePlacement(req, res, next) {
    try {
      const data = await registerService.deletePlacement(req.params.id);
      return successResponse(res, data, 'Register placement deleted successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async addAssetToGroup(req, res, next) {
    try {
      const result = await registerService.addAssetToGroup(req.body || {});
      return successResponse(res, result, 'Asset added to register group successfully', 201);
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }

  async assignUnplaced(req, res, next) {
    try {
      const result = await registerService.assignUnplaced(req.body || {});
      return successResponse(res, result, 'Unplaced assets assigned successfully');
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }
}

module.exports = new RegisterController();
