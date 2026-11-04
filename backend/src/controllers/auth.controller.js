const userService = require('../services/user.service');
const { successResponse, createdResponse } = require('../utils/apiResponse');

class AuthController {
  async register(req, res, next) {
    try {
      const { username, password, fullName, role } = req.body;
      const user = await userService.register({ username, password, fullName, role });
      return createdResponse(res, user, 'User registered successfully');
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { username, password } = req.body;
      const result = await userService.login({ username, password });
      return successResponse(res, result, 'Login successful');
    } catch (error) {
      next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      return successResponse(res, req.user, 'Current user retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
