const express = require('express');
const multer = require('multer');
const path = require('path');
const importController = require('../controllers/import.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');

const router = express.Router();

// รับไฟล์ .xlsx เข้าหน่วยความจำ (จำกัด 10 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/\.xlsx$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('รองรับเฉพาะไฟล์ .xlsx เท่านั้น'));
    }
  },
});

router.use(authenticate);
router.use(authorize('ADMIN', 'ASSET_MANAGER'));

router.post('/preview', upload.single('file'), importController.preview);
router.post('/commit', upload.single('file'), importController.commit);

module.exports = router;
