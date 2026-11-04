const express = require('express');
const userController = require('../controllers/user.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { validateIdParam } = require('../validators/common.validator');
const { updateUserValidator } = require('../validators/auth.validator');

const router = express.Router();

// All user management routes require ADMIN
router.use(authenticate, authorize('ADMIN'));

router.get('/', userController.getAll);
router.get('/:id', validateIdParam(), userController.getById);
router.put('/:id', validateIdParam(), updateUserValidator, userController.update);
router.delete('/:id', validateIdParam(), userController.delete);

module.exports = router;
