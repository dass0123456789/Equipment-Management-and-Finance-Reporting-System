const express = require('express');
const equipmentTypeController = require('../controllers/equipmentType.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { validateIdParam, namedEntityValidator } = require('../validators/common.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', equipmentTypeController.getAll);
router.get('/:id', validateIdParam(), equipmentTypeController.getById);
router.post('/', authorize('ADMIN', 'ASSET_MANAGER'), namedEntityValidator, equipmentTypeController.create);
router.put('/:id', authorize('ADMIN', 'ASSET_MANAGER'), validateIdParam(), namedEntityValidator, equipmentTypeController.update);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), equipmentTypeController.delete);

module.exports = router;
