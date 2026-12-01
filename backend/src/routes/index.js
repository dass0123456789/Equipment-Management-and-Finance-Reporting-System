const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const assetRoutes = require('./asset.routes');
const categoryRoutes = require('./category.routes');
const equipmentTypeRoutes = require('./equipmentType.routes');
const locationRoutes = require('./location.routes');
const qrCodeRoutes = require('./qrcode.routes');
const reportRoutes = require('./report.routes');
const importRoutes = require('./import.routes');
const registerRoutes = require('./register.routes');

const router = express.Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'EMFRS Backend API',
  });
});

// Mount module routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/assets', assetRoutes);
router.use('/categories', categoryRoutes);
router.use('/equipment-types', equipmentTypeRoutes);
router.use('/locations', locationRoutes);
router.use('/qrcode', qrCodeRoutes);
router.use('/reports', reportRoutes);
router.use('/imports', importRoutes);
router.use('/register', registerRoutes);

module.exports = router;
