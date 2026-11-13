const express = require('express');
const assetController = require('../controllers/asset.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { validateIdParam } = require('../validators/common.validator');
const {
  createAssetValidator,
  updateAssetValidator,
  listAssetQueryValidator,
} = require('../validators/asset.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', listAssetQueryValidator, assetController.getAll);
router.get('/stats', assetController.getStats);
router.get('/recent', assetController.getRecent);
router.get('/:id', validateIdParam(), assetController.getById);
router.post('/', authorize('ADMIN', 'ASSET_MANAGER'), createAssetValidator, assetController.create);
router.put('/:id', authorize('ADMIN', 'ASSET_MANAGER'), validateIdParam(), updateAssetValidator, assetController.update);
router.delete('/:id', authorize('ADMIN'), validateIdParam(), assetController.delete);

module.exports = router;
