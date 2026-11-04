const express = require('express');
const authController = require('../controllers/auth.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { loginValidator, registerValidator } = require('../validators/auth.validator');

const router = express.Router();

// Public routes
router.post('/login', loginValidator, authController.login);

// Protected routes
router.get('/me', authenticate, authController.getMe);
router.post('/register', authenticate, authorize('ADMIN'), registerValidator, authController.register);

module.exports = router;
