const express = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { validateIdParam, categoryValidator } = require('../validators/common.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.getAll);
router.get('/:id', validateIdParam(), categoryController.getById);
router.post('/', authorize('ADMIN', 'ASSET_MANAGER'), categoryValidator, categoryController.create);
router.put('/:id', authorize('ADMIN', 'ASSET_MANAGER'), validateIdParam(), categoryValidator, categoryController.update);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), categoryController.delete);

module.exports = router;
