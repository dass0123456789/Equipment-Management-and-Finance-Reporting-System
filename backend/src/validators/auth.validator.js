const { body } = require('express-validator');
const { validate } = require('./common.validator');

const loginValidator = [
  body('username')
    .trim()
    .notEmpty()
    .withMessage('Username is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  validate,
];

const registerValidator = [
  body('username')
    .trim()
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be between 3 and 50 characters')
    .matches(/^[a-zA-Z0-9_.-]+$/)
    .withMessage('Username can only contain alphanumeric characters, dots, underscores, and dashes'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('role')
    .optional()
    .isIn(['ADMIN', 'ASSET_MANAGER', 'TECHNICIAN'])
    .withMessage('Role must be one of: ADMIN, ASSET_MANAGER, TECHNICIAN'),
  validate,
];

const updateUserValidator = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('role')
    .optional()
    .isIn(['ADMIN', 'ASSET_MANAGER', 'TECHNICIAN'])
    .withMessage('Role must be one of: ADMIN, ASSET_MANAGER, TECHNICIAN'),
  body('password')
    .optional()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  validate,
];

module.exports = {
  loginValidator,
  registerValidator,
  updateUserValidator,
};
