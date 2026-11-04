const express = require('express');
const locationController = require('../controllers/location.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { validateIdParam, namedEntityValidator } = require('../validators/common.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', locationController.getAll);
router.get('/:id', validateIdParam(), locationController.getById);
router.post('/', authorize('ADMIN', 'ASSET_MANAGER'), namedEntityValidator, locationController.create);
router.put('/:id', authorize('ADMIN', 'ASSET_MANAGER'), validateIdParam(), namedEntityValidator, locationController.update);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), locationController.delete);

module.exports = router;
