/**
 * เลขครุภัณฑ์ตัวแทน (placeholder) สำหรับรายการที่ต้นฉบับไม่มีเลขครุภัณฑ์
 * รูปแบบ: BOOK-{part}-{page}-{seq} เช่น BOOK-1-21-1
 *
 * ใช้เพื่อ "ระบุตัวรายการในฐานข้อมูล/หน้าจัดการ" เท่านั้น
 * เอกสารราชการ (Excel / preview รายงาน) ต้องเว้นช่องเลขที่หรือรหัสว่างเสมอ
 */
const PLACEHOLDER_PATTERN = /^BOOK-\d+-\d+-\d+$/;

function isPlaceholderAssetNumber(value) {
  if (value === undefined || value === null) return false;
  return PLACEHOLDER_PATTERN.test(String(value).trim());
}

module.exports = { PLACEHOLDER_PATTERN, isPlaceholderAssetNumber };
