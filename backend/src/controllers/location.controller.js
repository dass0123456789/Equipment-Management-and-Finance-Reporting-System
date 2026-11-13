const locationService = require('../services/location.service');
const { successResponse, createdResponse } = require('../utils/apiResponse');

class LocationController {
  async getAll(req, res, next) {
    try {
      const locations = await locationService.getAll();
      return successResponse(res, locations, 'Locations retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const location = await locationService.getById(req.params.id);
      return successResponse(res, location, 'Location retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const { name, agency } = req.body;
      const location = await locationService.create({ name, agency });
      return createdResponse(res, location, 'Location created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const { name, agency } = req.body;
      const updatedLocation = await locationService.update(req.params.id, { name, agency });
      return successResponse(res, updatedLocation, 'Location updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      await locationService.delete(req.params.id);
      return successResponse(res, null, 'Location deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new LocationController();
