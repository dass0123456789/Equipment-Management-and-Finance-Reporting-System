const express = require('express');
const qrCodeController = require('../controllers/qrcode.controller');
const authenticate = require('../middleware/auth');

const router = express.Router();

router.get('/:assetNumber', authenticate, qrCodeController.getQrCode);

module.exports = router;
