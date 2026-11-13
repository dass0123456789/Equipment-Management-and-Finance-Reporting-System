/**
 * Thai fiscal year helpers (ปีงบประมาณไทย: 1 ตุลาคม – 30 กันยายน)
 * ระบบใช้ปี พ.ศ. เป็นค่าหลัก (เช่น 2569)
 */

/**
 * แปลงค่าปีที่รับมาให้เป็น พ.ศ.
 * - 2570 → 2570 (พ.ศ.)
 * - 2026 → 2569 (ค.ศ. → พ.ศ.)
 * @param {string|number} value
 * @returns {number|null}
 */
const resolveFiscalYear = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed)) return null;
  return parsed > 2400 ? parsed : parsed + 543;
};

/**
 * ช่วงวันที่ของปีงบประมาณ (ค.ศ. ตามที่เก็บใน DB)
 * ปีงบประมาณ 2569 = 2025-10-01T00:00:00.000Z – 2026-09-30T23:59:59.999Z
 * @param {string|number} thaiYear
 * @returns {{thaiYear:number, gregorianYear:number, start:Date, end:Date}|null}
 */
const getFiscalYearRange = (thaiYear) => {
  const year = resolveFiscalYear(thaiYear);
  if (!year) return null;

  const gregorianYear = year - 543;
  const start = new Date(Date.UTC(gregorianYear - 1, 9, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(gregorianYear, 8, 30, 23, 59, 59, 999));

  return { thaiYear: year, gregorianYear, start, end };
};

/**
 * ปีงบประมาณปัจจุบัน (พ.ศ.)
 * @param {Date} [now]
 * @returns {number}
 */
const getCurrentFiscalYear = (now = new Date()) => {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed: 9 = ตุลาคม
  const fiscalYearAD = currentMonth >= 9 ? currentYear + 1 : currentYear;
  return fiscalYearAD + 543;
};

/**
 * สร้างเงื่อนไข Prisma สำหรับกรอง acquisitionDate ตามปีงบประมาณ
 * @param {string|number} thaiYear
 * @returns {{gte:Date, lte:Date}|null}
 */
const buildFiscalYearFilter = (thaiYear) => {
  const range = getFiscalYearRange(thaiYear);
  if (!range) return null;
  return { gte: range.start, lte: range.end };
};

module.exports = {
  resolveFiscalYear,
  getFiscalYearRange,
  getCurrentFiscalYear,
  buildFiscalYearFilter,
};
