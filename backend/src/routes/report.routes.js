const express = require('express');
const reportController = require('../controllers/report.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.use(authenticate);

router.get('/fiscal-years', reportController.fiscalYears);
router.get('/preview', reportController.preview);
router.get('/export-excel', reportController.exportExcel);

// เล่มทะเบียน (ส่วนที่ 1/2) — เฉพาะผู้ที่มีสิทธิ์จัดทำรายงาน
router.get('/export-book', authorize('ADMIN', 'ASSET_MANAGER'), reportController.exportBook);

module.exports = router;
