const assetService = require('../services/asset.service');
const { successResponse, createdResponse, paginatedResponse } = require('../utils/apiResponse');

class AssetController {
  async getAll(req, res, next) {
    try {
      const { assets, pagination } = await assetService.getAll(req.query);
      return paginatedResponse(res, assets, pagination, 'Assets retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getStats(req, res, next) {
    try {
      const stats = await assetService.getStats(req.query);
      return successResponse(res, stats, 'Asset statistics retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getRecent(req, res, next) {
    try {
      const limit = req.query.limit || 10;
      const recent = await assetService.getRecent(limit, req.query);
      return successResponse(res, recent, 'Recent assets retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const asset = await assetService.getById(req.params.id);
      return successResponse(res, asset, 'Asset retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const asset = await assetService.create(req.body);
      return createdResponse(res, asset, 'Asset created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const updatedAsset = await assetService.update(req.params.id, req.body);
      return successResponse(res, updatedAsset, 'Asset updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      await assetService.delete(req.params.id);
      return successResponse(res, null, 'Asset deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AssetController();
