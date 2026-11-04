const equipmentTypeService = require('../services/equipmentType.service');
const { successResponse, createdResponse } = require('../utils/apiResponse');

class EquipmentTypeController {
  async getAll(req, res, next) {
    try {
      const equipmentTypes = await equipmentTypeService.getAll();
      return successResponse(res, equipmentTypes, 'Equipment types retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const equipmentType = await equipmentTypeService.getById(req.params.id);
      return successResponse(res, equipmentType, 'Equipment type retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const { name } = req.body;
      const equipmentType = await equipmentTypeService.create({ name });
      return createdResponse(res, equipmentType, 'Equipment type created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const { name } = req.body;
      const updatedEquipmentType = await equipmentTypeService.update(req.params.id, { name });
      return successResponse(res, updatedEquipmentType, 'Equipment type updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      await equipmentTypeService.delete(req.params.id);
      return successResponse(res, null, 'Equipment type deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new EquipmentTypeController();
