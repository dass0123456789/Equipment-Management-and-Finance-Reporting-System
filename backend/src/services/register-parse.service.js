/**
 * Register Parse Service — แกะ "แบบทะเบียนครุภัณฑ์" เป็นโครงเล่ม (กลุ่ม → แผ่นที่ → รายการ)
 *
 * ต่างจาก import.service.js ที่ยุบทุกอย่างเป็น 1 record:
 * - ที่นี่เก็บ "บรรทัดเดิม" ของทุกคอลัมน์ไว้ใน layoutLines เพื่อพิมพ์ซ้ำให้ตรงต้นฉบับ
 * - ที่นี่เก็บเลขแผ่นที่จริงของเล่ม (แผ่นที่ N) ไม่ generate ใหม่
 *
 * โครงผลลัพธ์:
 * {
 *   groups: [{
 *     label, orderIndex, pageStart, pageEnd, sheetName,
 *     pages: [{ page, items: [{ lines: {"2":[...], "3":[...]}, digitsKey, name, price, dateText, sourceRow }] }]
 *   }]
 * }
 */
const ExcelJS = require('exceljs');

const SKIP_SHEET_LABELS = [/^ตัดโอน/];
const COLUMN_COUNT = 12;

/** ข้อความในเซลล์ (รองรับ Date / richText / formula) */
function cellText(cell) {
  const value = cell.value;
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return '';
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('').trim();
    }
    if (value.text !== undefined) return String(value.text).trim();
    if (value.result !== undefined) return String(value.result).trim();
    return '';
  }
  return String(value).trim();
}

/** แยกข้อความหลายบรรทัดในเซลล์เดียวออกเป็นหลายบรรทัด */
function toLines(text) {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+$/, '').trim())
    .filter((line) => line !== '');
}

function isPageStart(text) {
  // ต้นฉบับชีต "ตัดโอน" พิมพ์ "แบบทะเทียนครุภัณฑ์" (ตก "บ") — ต้องรับทั้งสองแบบ
  return /^แบบทะ(เบียน|เทียน)ครุภัณฑ์/.test(text);
}

/** ดึงหน่วยงานผู้รับโอนจากหัวเรื่อง "แบบทะเบียนครุภัณฑ์ สบพ. ตัดโอนให้ สวก." */
function extractTransferTo(text) {
  const match = /ตัดโอนให้\s*(.+)$/.exec(text);
  if (!match) return null;
  const value = match[1].replace(/[\s.…]+$/g, '').trim();
  return value || null;
}

function isSignatureRow(row) {
  for (let c = 1; c <= COLUMN_COUNT; c += 1) {
    const t = cellText(row.getCell(c));
    if (t.includes('(ลงชื่อ') || t.includes('ผู้ตรวจสอบ')) return true;
  }
  return false;
}

function isGroupNumberRow(row) {
  let count = 0;
  for (let c = 1; c <= COLUMN_COUNT; c += 1) {
    const t = cellText(row.getCell(c));
    if (!t) continue;
    if (!/^\(\d{1,2}\)$/.test(t)) return false;
    count += 1;
  }
  return count >= 1;
}

const HEADER_KEYWORD_RE =
  /(รหัส|ราคาต่อ|หน่วย\(บาท\)|ได้มา|เอกสาร|การจ่าย|เปลี่ยนแปลง|และทะเบียน|ขนาดและลักษณะ|เลขที่หรือ|หมายเลข|ยี่ห้อ\s*ชนิด|ใช้ประจำที่|หลักฐาน|รายการ|หมายเหตุ|หมายหตุ|ผู้ใช้ครุภัณฑ์)/;

function isTableHeaderRow(text) {
  return text.replace(/\s/g, '').startsWith('วันเดือนปี');
}

function countHeaderKeywords(row) {
  let count = 0;
  for (let c = 1; c <= COLUMN_COUNT; c += 1) {
    if (HEADER_KEYWORD_RE.test(cellText(row.getCell(c)))) count += 1;
  }
  return count;
}

function isSystemRow(row) {
  for (let c = 1; c <= COLUMN_COUNT; c += 1) {
    if (cellText(row.getCell(c)).includes('ส่วนราชการ')) return true;
  }
  return false;
}

function parseSheetSpec(sheetName) {
  const match = /^(\d+)\s*-\s*(\d+)\s+(.+)$/.exec(sheetName.trim());
  if (match) {
    return { pageStart: Number(match[1]), pageEnd: Number(match[2]), label: match[3].trim() };
  }
  return { pageStart: null, pageEnd: null, label: sheetName.trim() };
}

/** แยกชื่อประเภทจากหัวฟอร์ม "ประเภท (2)      ครุภัณฑ์ไฟฟ้าและวิทยุ " */
function extractCategories(text) {
  const cleaned = text
    .replace(/ประเภท\s*\(2\)/, '')
    .replace(/^[\s.…]+/, '')
    .replace(/[\s.…]+$/, '');
  if (!cleaned) return [];
  return cleaned
    .split(/[,]/)
    .map((part) => part.replace(/[\s.…]+/g, ' ').trim())
    .filter(Boolean);
}

/** แยกชื่อชนิดจากหัวฟอร์ม "ชื่อหรือชนิดครุภัณฑ์ (3)  ปั๊มลม,บันได" */
function extractTypes(text) {
  const cleaned = text.replace(/ชื่อหรือชนิดครุภัณฑ์\s*\(3\)/, '').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/[,]/)
    .map((part) => part.replace(/[\s.…]+/g, ' ').trim())
    .filter(Boolean);
}

/** แยกหน่วยงาน/สถานที่จาก "หน่วยงาน (1)   ฝบพ./สบพ    สำนักส่งเสริม..." */
function extractAgency(text) {
  const cleaned = text.replace(/หน่วยงาน\s*\(1\)/, '').replace(/^[\s.…]+/, '').trim();
  if (!cleaned) return { locationHint: null, agency: null };
  const parts = cleaned.split(/\s{2,}/).map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { locationHint: parts[0], agency: parts.slice(1).join(' ') };
  }
  return { locationHint: null, agency: parts[0] || null };
}

/**
 * แกะ worksheet เดียว
 * @returns {{label, sheetName, orderIndex, pageStart, pageEnd, pages: Array}}
 */
function parseWorksheet(worksheet, orderIndex, options = {}) {
  const { mode = 'register' } = options;
  const isTransfer = mode === 'transfer';
  const spec = parseSheetSpec(worksheet.name);
  const pageMap = new Map();
  let currentPage = null;
  let inPage = false;
  let headerMode = false;
  let currentItem = null;
  let pageMeta = { categories: [], types: [], agency: null, locationHint: null };
  const pageMetaMap = new Map();
  let transferTo = null;

  // ชีต "ตัดโอน" ไม่มีวันที่ในคอลัมน์ 1 — ใช้คอลัมน์หลัก (4/5/6/8) เป็นตัวบอกจุดเริ่มรายการใหม่
  const TRANSFER_ITEM_COLUMNS = [4, 5, 6, 8];
  const isTransferItemStart = (row) =>
    isTransfer &&
    TRANSFER_ITEM_COLUMNS.some((column) => cellText(row.getCell(column)) !== '');

  const flushItem = () => {
    if (!currentItem) return;
    const hasContent = Object.values(currentItem.lines).some((lines) => lines.length > 0);
    if (hasContent && currentPage !== null) {
      if (!pageMap.has(currentPage)) pageMap.set(currentPage, []);
      pageMap.get(currentPage).push(currentItem);
    }
    currentItem = null;
  };

  for (let r = 1; r <= worksheet.rowCount; r += 1) {
    const row = worksheet.getRow(r);
    const colA = cellText(row.getCell(1));
    const colAValue = row.getCell(1).value;
    // วันที่ในต้นฉบับเป็น Date object (cellText คืน '' ) จึงต้องเช็คค่าวัตถุดิบด้วย
    const colAHasValue =
      colAValue !== null && colAValue !== undefined && String(colAValue).trim() !== '';

    if (isPageStart(colA)) {
      flushItem();
      if (!transferTo) {
        const found = extractTransferTo(colA);
        if (found) transferTo = found;
      }
      inPage = true;
      headerMode = false;
      currentPage = null;
      continue;
    }
    if (!inPage) continue;

    if (isSignatureRow(row)) {
      flushItem();
      inPage = false;
      continue;
    }

    // แถว "แผ่นที่ N" และ "ส่วนราชการ ..." อยู่แถวเดียวกัน — ต้องอ่านเลขแผ่นก่อนตัดสินว่าเป็นแถวระบบ
    const pageMatch = /แผ่นที่\s*([0-9]+)/.exec(colA);
    if (pageMatch) {
      flushItem();
      currentPage = Number(pageMatch[1]);
      if (!pageMetaMap.has(currentPage)) {
        pageMetaMap.set(currentPage, { categories: [], types: [], agency: null, locationHint: null });
      }
      pageMeta = pageMetaMap.get(currentPage);
      continue;
    }
    if (isSystemRow(row)) continue;

    if (isGroupNumberRow(row)) {
      headerMode = false;
      continue;
    }
    if (isTableHeaderRow(colA)) {
      headerMode = true;
      continue;
    }
    if (headerMode) {
      if (countHeaderKeywords(row) >= 2) continue;
      headerMode = false;
    }

    // หัวฟอร์ม (ประเภท (2) / ชื่อหรือชนิด (3) / หน่วยงาน (1)) — ไม่ใช่ข้อมูล
    let isFormHeader = false;
    for (let c = 1; c <= COLUMN_COUNT; c += 1) {
      const t = cellText(row.getCell(c));
      if (t.includes('ประเภท') && t.includes('(2)')) {
        pageMeta.categories = extractCategories(t);
        isFormHeader = true;
      } else if (t.includes('ชื่อหรือชนิดครุภัณฑ์')) {
        pageMeta.types = extractTypes(t);
        isFormHeader = true;
      } else if (t.includes('หน่วยงาน') && t.includes('(1)')) {
        const { locationHint, agency } = extractAgency(t);
        pageMeta.locationHint = locationHint;
        pageMeta.agency = agency;
        isFormHeader = true;
      }
    }
    if (isFormHeader) continue;

    const lineValues = [];
    let anyText = false;
    for (let c = 1; c <= COLUMN_COUNT; c += 1) {
      const lines = toLines(cellText(row.getCell(c)));
      lineValues[c] = lines;
      if (lines.length) anyText = true;
    }
    if (!anyText) continue;

    // แถวที่คอลัมน์ A มีค่า (รวมวันที่แบบ Date) = เริ่มรายการใหม่ (แถวต่อเนื่อง A ว่าง)
    // ชีตตัดโอนไม่มีวันที่ → ใช้คอลัมน์ 4/5/6/8 เป็นตัวบอกจุดเริ่มรายการ
    if (colAHasValue || isTransferItemStart(row)) {
      flushItem();
      const rawA = row.getCell(1).value;
      currentItem = {
        sourceRow: r,
        dateRaw: rawA instanceof Date ? rawA.toISOString() : String(rawA).trim(),
        dateText: lineValues[1] ? lineValues[1].join(' ') : '',
        lines: {},
        digitsKey: '',
        name: '',
        price: null,
      };
    }
    if (!currentItem) {
      currentItem = {
        sourceRow: r,
        dateText: '',
        lines: {},
        digitsKey: '',
        name: '',
        price: null,
      };
    }

    for (let c = 1; c <= COLUMN_COUNT; c += 1) {
      const lines = lineValues[c];
      if (!lines || !lines.length) continue;
      // คอลัมน์ 1 (วันที่) ไม่เก็บ — renderer จะ format จากวันที่ใน DB เพื่อกันวันที่เพี้ยนของต้นฉบับ
      if (c === 1) continue;
      const key = String(c);
      if (!currentItem.lines[key]) currentItem.lines[key] = [];
      currentItem.lines[key].push(...lines);
    }
  }
  flushItem();

  // คำนวณค่าที่ใช้จับคู่กับ DB
  const pages = [...pageMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([page, items]) => ({
      page,
      meta: pageMetaMap.get(page) || { categories: [], types: [], agency: null, locationHint: null },
      items: items.map((item, index) => {
        const col2 = (item.lines['2'] || []).join('').replace(/\s+/g, '');
        const col3 = (item.lines['3'] || []).join(' ').replace(/\s+/g, ' ').trim();
        const col5 = (item.lines['5'] || [])[0] || '';
        const priceText = String(col5).replace(/[^0-9.]/g, '');
        const price = priceText ? Number.parseFloat(priceText) : null;
        return {
          ...item,
          orderInPage: index,
          digitsKey: col2.replace(/\D/g, ''),
          name: col3,
          price: Number.isFinite(price) ? price : null,
        };
      }),
    }));

  const foundPages = pages.map((p) => p.page);
  return {
    label: spec.label,
    sheetName: worksheet.name,
    orderIndex,
    pageStart: spec.pageStart ?? (foundPages.length ? Math.min(...foundPages) : null),
    pageEnd: spec.pageEnd ?? (foundPages.length ? Math.max(...foundPages) : null),
    transferTo,
    pages,
    itemCount: pages.reduce((sum, p) => sum + p.items.length, 0),
  };
}

/**
 * แกะไฟล์ .xlsx ทั้งไฟล์
 * @param {Buffer} buffer
 * @param {{ skipHidden?: boolean, mode?: 'register'|'transfer' }} options
 *   mode = 'register' (ค่าเริ่มต้น) → ข้าม sheet "ตัดโอน"
 *   mode = 'transfer' → เลือกเฉพาะ sheet "ตัดโอน"
 */
async function parseRegisterWorkbook(buffer, options = {}) {
  const { skipHidden = true, mode = 'register' } = options;
  const isTransfer = mode === 'transfer';
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const groups = [];
  let orderIndex = 0;
  for (const worksheet of workbook.worksheets) {
    if (!worksheet || worksheet.rowCount === 0) continue;
    if (skipHidden && worksheet.state && worksheet.state !== 'visible') continue;
    const isTransferSheet = SKIP_SHEET_LABELS.some((re) => re.test(worksheet.name));
    if (isTransfer ? !isTransferSheet : isTransferSheet) continue;

    const parsed = parseWorksheet(worksheet, orderIndex, { mode });
    if (parsed.itemCount === 0) continue;
    groups.push(parsed);
    orderIndex += 1;
  }

  return { groups };
}

module.exports = {
  parseRegisterWorkbook,
  parseWorksheet,
};
