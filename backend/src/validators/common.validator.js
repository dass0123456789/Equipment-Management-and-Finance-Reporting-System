const { validationResult, param, query, body } = require('express-validator');
const { errorResponse } = require('../utils/apiResponse');

/**
 * Middleware to check validation results from express-validator
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));
    return errorResponse(res, 'Validation failed', 400, formattedErrors);
  }
  next();
};

/**
 * Validate UUID param
 */
const validateIdParam = (paramName = 'id') => [
  param(paramName)
    .trim()
    .isUUID()
    .withMessage(`${paramName} must be a valid UUID`),
  validate,
];

/**
 * Validate pagination and sorting query parameters
 */
const paginationQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be an integer >= 1'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be an integer between 1 and 100'),
  validate,
];

/**
 * Validate standard name-only entities (EquipmentType, Location)
 */
const namedEntityValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
  validate,
];

/**
 * Validate Location entity (name required, agency optional)
 */
const locationValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
  body('agency')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage('Agency cannot exceed 255 characters'),
  validate,
];

/**
 * Validate Category entity (code optional, name required)
 */
const categoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
  body('code')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 50 })
    .withMessage('Code cannot exceed 50 characters'),
  validate,
];

module.exports = {
  validate,
  validateIdParam,
  paginationQueryValidator,
  namedEntityValidator,
  locationValidator,
  categoryValidator,
};
