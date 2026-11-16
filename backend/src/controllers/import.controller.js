const importService = require('../services/import.service');
const { successResponse, errorResponse } = require('../utils/apiResponse');

/** ตรวจไฟล์อัปโหลด */
function validateUpload(req, res) {
  if (!req.file) {
    errorResponse(res, 'กรุณาแนบไฟล์ Excel (.xlsx)', 400);
    return false;
  }
  if (!/\.xlsx$/i.test(req.file.originalname || '')) {
    errorResponse(res, 'รองรับเฉพาะไฟล์ .xlsx เท่านั้น', 400);
    return false;
  }
  return true;
}

/**
 * POST /api/imports/preview — แกะไฟล์เพื่อแสดงตัวอย่าง (ไม่เขียน DB)
 */
async function preview(req, res, next) {
  try {
    if (!validateUpload(req, res)) return;
    const result = await importService.previewImport(req.file.buffer);
    return successResponse(res, result, 'Import preview parsed successfully');
  } catch (error) {
    if (!error.statusCode) error.statusCode = 500;
    next(error);
  }
}

/**
 * POST /api/imports/commit — แกะไฟล์แล้วบันทึกลงฐานข้อมูลจริง (upsert ตามเลขครุภัณฑ์)
 */
async function commit(req, res, next) {
  try {
    if (!validateUpload(req, res)) return;
    const result = await importService.commitImport(req.file.buffer);
    return successResponse(res, result, 'Import completed');
  } catch (error) {
    if (!error.statusCode) error.statusCode = 500;
    next(error);
  }
}

module.exports = { preview, commit };
