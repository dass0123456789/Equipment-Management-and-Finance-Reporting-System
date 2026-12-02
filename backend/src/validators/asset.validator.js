const { body, query } = require('express-validator');
const { validate } = require('./common.validator');

const createAssetValidator = [
  body('assetNumber')
    .trim()
    .notEmpty()
    .withMessage('Asset number is required')
    .isLength({ max: 100 })
    .withMessage('Asset number cannot exceed 100 characters'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Asset name is required')
    .isLength({ max: 255 })
    .withMessage('Asset name cannot exceed 255 characters'),
  body('serialNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 100 })
    .withMessage('Serial number cannot exceed 100 characters'),
  body('price')
    .optional({ nullable: true })
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('acquisitionDate')
    .optional({ nullable: true })
    .isISO8601()
    .toDate()
    .withMessage('Acquisition date must be a valid ISO8601 date'),
  body('acquisitionMethod')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Acquisition method cannot exceed 150 characters'),
  body(['documentRef', 'documentReference'])
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Document reference cannot exceed 150 characters'),
  body('disbursementProof')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Disbursement proof cannot exceed 150 characters'),
  body('changeDetails')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage('Change details cannot exceed 255 characters'),
  body('changeDocumentRef')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Change document reference cannot exceed 150 characters'),
  body('custodian')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Custodian cannot exceed 150 characters'),
  body('status')
    .optional()
    .isIn(['ACTIVE', 'REPAIRING', 'DISPOSED'])
    .withMessage('Status must be one of: ACTIVE, REPAIRING, DISPOSED'),
  body('remarks')
    .optional({ nullable: true })
    .trim(),
  body('categoryId')
    .trim()
    .notEmpty()
    .withMessage('Category ID is required')
    .isUUID()
    .withMessage('Category ID must be a valid UUID'),
  body('equipmentTypeId')
    .trim()
    .notEmpty()
    .withMessage('Equipment Type ID is required')
    .isUUID()
    .withMessage('Equipment Type ID must be a valid UUID'),
  body('locationId')
    .trim()
    .notEmpty()
    .withMessage('Location ID is required')
    .isUUID()
    .withMessage('Location ID must be a valid UUID'),
  body('groupId')
    .trim()
    .notEmpty()
    .withMessage('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการจัดครุภัณฑ์เข้าเล่ม')
    .isUUID()
    .withMessage('Group ID must be a valid UUID'),
  body('page')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('เลขแผ่นที่ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
    .toInt(),
  body('newPage')
    .optional({ nullable: true })
    .isBoolean()
    .withMessage('newPage ต้องเป็น true/false')
    .toBoolean(),
  validate,
];

const updateAssetValidator = [
  body('assetNumber')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Asset number cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Asset number cannot exceed 100 characters'),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Asset name cannot be empty')
    .isLength({ max: 255 })
    .withMessage('Asset name cannot exceed 255 characters'),
  body('serialNumber')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 100 })
    .withMessage('Serial number cannot exceed 100 characters'),
  body('price')
    .optional({ nullable: true })
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('acquisitionDate')
    .optional({ nullable: true })
    .isISO8601()
    .toDate()
    .withMessage('Acquisition date must be a valid ISO8601 date'),
  body('acquisitionMethod')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Acquisition method cannot exceed 150 characters'),
  body(['documentRef', 'documentReference'])
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Document reference cannot exceed 150 characters'),
  body('disbursementProof')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Disbursement proof cannot exceed 150 characters'),
  body('changeDetails')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage('Change details cannot exceed 255 characters'),
  body('changeDocumentRef')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Change document reference cannot exceed 150 characters'),
  body('custodian')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Custodian cannot exceed 150 characters'),
  body('status')
    .optional()
    .isIn(['ACTIVE', 'REPAIRING', 'DISPOSED'])
    .withMessage('Status must be one of: ACTIVE, REPAIRING, DISPOSED'),
  body('remarks')
    .optional({ nullable: true })
    .trim(),
  body('categoryId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('Category ID must be a valid UUID'),
  body('equipmentTypeId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('Equipment Type ID must be a valid UUID'),
  body('locationId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('Location ID must be a valid UUID'),
  body('groupId')
    .optional({ nullable: true })
    .trim()
    .isUUID()
    .withMessage('Group ID must be a valid UUID'),
  body('page')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('เลขแผ่นที่ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
    .toInt(),
  body('newPage')
    .optional({ nullable: true })
    .isBoolean()
    .withMessage('newPage ต้องเป็น true/false')
    .toBoolean(),
  validate,
];

const listAssetQueryValidator = [
  query('search')
    .optional()
    .trim(),
  query('categoryId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('categoryId must be a valid UUID'),
  query('equipmentTypeId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('equipmentTypeId must be a valid UUID'),
  query('locationId')
    .optional()
    .trim()
    .isUUID()
    .withMessage('locationId must be a valid UUID'),
  query('status')
    .optional()
    .isIn(['ACTIVE', 'REPAIRING', 'DISPOSED'])
    .withMessage('Status must be one of: ACTIVE, REPAIRING, DISPOSED'),
  query('unplaced')
    .optional()
    .isIn(['true', 'false', '1', '0'])
    .withMessage('unplaced must be true/false'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be an integer >= 1'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be an integer between 1 and 100'),
  validate,
];

module.exports = {
  createAssetValidator,
  updateAssetValidator,
  listAssetQueryValidator,
};
