const express = require('express');
const reportController = require('../controllers/report.controller');
const authenticate = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/fiscal-years', reportController.fiscalYears);
router.get('/preview', reportController.preview);
router.get('/export-excel', reportController.exportExcel);

module.exports = router;
