const { errorResponse } = require('../utils/apiResponse');

/**
 * Middleware factory for role-based authorization
 * @param  {...string} allowedRoles Roles allowed to access the endpoint (e.g. 'ADMIN', 'ASSET_MANAGER', 'TECHNICIAN')
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(
        res,
        `Access denied. Required roles: ${allowedRoles.join(', ')}. Current role: ${req.user.role}`,
        403
      );
    }

    next();
  };
};

module.exports = authorize;
