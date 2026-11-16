/**
 * Import Service — อัปโหลดไฟล์แบบทะเบียนครุภัณฑ์ (.xlsx) แล้วแกะข้อมูลลงฐานข้อมูล
 *
 * รองรับไฟล์จริงของกรมประชาสัมพันธ์ซึ่งมีลักษณะ:
 * - หลาย sheet ต่อไฟล์ (แบ่งตามช่วงเลขทะเบียน เช่น "1-4 ครุภัณฑ์ในส่วน", "5-39 วิทยุ อส.")
 * - 1 sheet = หลายหน้าฟอร์ม (แบ่งด้วยแถวที่ขึ้นต้นด้วย "แบบทะเบียนครุภัณฑ์")
 * - ข้อมูล 1 รายการ = หลายแถว (ชื่อ/เลขที่เอกสาร/หมายเลข ต่อเนื่องในแถวถัดไป
 *   โดยแถวต่อเนื่องจะว่างที่คอลัมน์ วันที่ (A))
 * - วันที่ 2 รูปแบบ: ข้อความไทย ("19 ธ.ค. 32") หรือ Date object ของ Excel
 * - ราคา 2 รูปแบบ: "2,700.-" (ข้อความ) หรือ 2682194.66 (ตัวเลข)
 */
const ExcelJS = require('exceljs');
const prisma = require('../utils/prisma');

const THAI_MONTHS = [
  { re: /^ม\.?ค\.?|มกราคม/, m: 1 },
  { re: /^ก\.?พ\.?|กุมภาพันธ์/, m: 2 },
  { re: /^มี\.?ค\.?|มีนาคม/, m: 3 },
  { re: /^เม\.?ย\.?|เมษายน/, m: 4 },
  { re: /^พ\.?ค\.?|พฤษภาคม/, m: 5 },
  { re: /^มิ\.?ย\.?|มิถุนายน/, m: 6 },
  { re: /^ก\.?ค\.?|กรกฎาคม/, m: 7 },
  { re: /^ส\.?ค\.?|สิงหาคม/, m: 8 },
  { re: /^ก\.?ย\.?|กันยายน/, m: 9 },
  { re: /^ต\.?ค\.?|ตุลาคม/, m: 10 },
  { re: /^พ\.?ย\.?|พฤศจิกายน/, m: 11 },
  { re: /^ธ\.?ค\.?|ธันวาคม/, m: 12 },
];

/** เก็บค่า cell เป็นข้อความ (รองรับ richText) */
function cellText(cell) {
  const v = cell.value;
  if (v == null) return '';
  if (v instanceof Date) return { __date: v };
  if (typeof v === 'object' && v.richText) return v.richText.map((x) => x.text).join('').trim();
  return String(v).trim();
}

/** แปลงข้อความวันที่ไทย "19 ธ.ค. 32" / "22 มิ.ย.59" / "1 ต.ค.2539" เป็น Date */
function parseThaiDateText(text) {
  // รับทั้งแบบมี/ไม่มีช่องว่างระหว่างเดือนกับปี ("ธ.ค. 32" และ "ต.ค.2539")
  const m = text.match(/^(\d{1,2})\s+([^\d]+?)(\d{2,4})?\s*$/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const monthTok = m[2].replace(/[\s.]+$/, '').replace(/\.$/, '');
  const yearPart = m[3] || '';
  const month = THAI_MONTHS.find((t) => t.re.test(monthTok));
  if (!month) return null;
  let year = parseInt(yearPart, 10);
  if (Number.isNaN(year)) return null;
  if (year < 100) {
    // พ.ศ. 2 หลัก: 32 → 2532 (ปัจจุบัน+เล็กน้อย), หลักการ ≤ 69 → 25xx
    year = year <= 69 ? 2500 + year : 2400 + year;
  } else if (year < 2400) {
    year += 543; // ค.ศ. 4 หลัก → พ.ศ.
  }
  if (day < 1 || day > 31 || month.m < 1 || month.m > 12) return null;
  const date = new Date(Date.UTC(year - 543, month.m - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** แปลงค่าวันที่จาก cell (Date object หรือข้อความไทย) */
function parseCellDate(cell) {
  const v = cell.value;
  if (v instanceof Date) return v;
  const text = typeof v === 'string' ? v.trim() : cellText(cell);
  if (!text || text === '-') return null;
  return parseThaiDateText(text);
}

/** แปลงราคา "2,700.-" / "2,621.50.-" / 2682194.66 เป็นตัวเลข */
function parsePrice(cell) {
  const v = cell.value;
  if (v == null) return null;
  if (typeof v === 'number') return v > 0 ? v : null;
  let text = String(v).trim().replace(/\s|บาท/g, '');
  if (!text || text === '-') return null;
  text = text.replace(/\.-+$/, '').replace(/\.+$/, '').replace(/,/g, '');
  const num = parseFloat(text);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function clean(value) {
  if (value == null) return null;
  const t = String(value).trim();
  // '"' = เครื่องหมาย "เหมือนแถวบน" ในไฟล์จริง — ไม่ใช่ข้อมูล
  if (!t || t === '-' || /^["””']{1,2}$/.test(t)) return null;
  return t;
}

/**
 * สถานะครุภัณฑ์จากข้อความช่อง "หมายเหตุ/ผู้ใช้ครุภัณฑ์" (คอลัมน์ 12)
 * มี "ชำรุด / ทอดตลาด / จำหน่าย" → DISPOSED, "ส่งซ่อม / ซ่อม" → REPAIRING, ไม่มี → ACTIVE
 */
function statusFromRemarks(remarks) {
  const text = remarks || '';
  if (/ชำรุด|ทอดตลาด|จำหน่าย/.test(text)) return 'DISPOSED';
  if (/ส่งซ่อม|ซ่อม/.test(text)) return 'REPAIRING';
  return 'ACTIVE';
}

/**
 * ตรวจว่าแถวเป็น "จุดเริ่มหน้าฟอร์ม" — คอลัมน์ A ขึ้นต้นด้วย "แบบทะเบียนครุภัณฑ์"
 */
function isPageStart(text) {
  return text.startsWith('แบบทะเบียนครุภัณฑ์');
}

/**
 * ตรวจว่าแถวเป็นแถวลงนาม/ผู้ตรวจสอบ (จุดจบของตารางข้อมูล)
 */
function isSignatureRow(text) {
  return text.includes('(ลงชื่อ') || text.includes('ผู้ตรวจสอบ');
}

/** ตรวจว่ามีข้อความใดในคอลัมน์ 1–12 ของแถว ตรงกับ keyword */
function rowTextsInclude(row, keyword) {
  for (let c = 1; c <= 12; c += 1) {
    const t = cellText(row.getCell(c));
    if (typeof t === 'string' && t.includes(keyword)) return true;
  }
  return false;
}

/** ตรวจว่าเป็นแถวกลุ่มเลขช่อง เช่น "(4)", "(5)", "(6)" (ไม่มีข้อมูลจริง) */
function isGroupRow(row) {
  let count = 0;
  for (let c = 1; c <= 12; c += 1) {
    const t = cellText(row.getCell(c));
    if (typeof t !== 'string' || !t) continue;
    if (!/^\(\d{1,2}\)$/.test(t)) return false;
    count += 1;
  }
  return count >= 1;
}

const HEADER_KEYWORD_RE = /(รหัส|ราคาต่อ|หน่วย\(บาท\)|ได้มา|เอกสาร|การจ่าย|เปลี่ยนแปลง|และทะเบียน|ขนาดและลักษณะ|เลขที่หรือ|หมายเลข|ยี่ห้อ\s*ชนิด|ใช้ประจำที่|หลักฐาน|รายการ|หมายเหตุ|หมายหตุ|ผู้ใช้ครุภัณฑ์)/;

/** นับจำนวน cell ที่ตรง keyword ของหัวตาราง */
function countHeaderKeywords(row) {
  let count = 0;
  for (let c = 1; c <= 12; c += 1) {
    const t = cellText(row.getCell(c));
    if (typeof t === 'string' && HEADER_KEYWORD_RE.test(t)) count += 1;
  }
  return count;
}

/** ตรวจแถวหัวตารางแถวแรก "วัน เดือน ปี" */
function isTableHeaderRow(text) {
  return text.replace(/\s/g, '').startsWith('วันเดือนปี');
}

/** แยกข้อความหัวฟอร์ม "ประเภท (2)….ครุภัณฑ์สำนักงาน" → รายการชื่อประเภท */
function extractCategoryNames(text) {
  let t = text.replace(/ประเภท\s*\(2\)/, '').replace(/^[\s.…]+/, '').replace(/[\s.…]+$/, '');
  if (!t) return [];
  // ต้นแบบใช้จุดไข่ปลา '….' คั่นชื่อหลายประเภท เช่น "ครุภัณฑ์ไฟฟ้าและวิทยุ ,ครุภัณฑ์สำนักงาน"
  return t
    .split(/[,،]/)
    .map((s) => s.replace(/^[\s.…]+/, '').replace(/[\s.…]+$/, '').trim())
    .filter(Boolean);
}

/** แยกข้อความหัวฟอร์ม "ชื่อหรือชนิดครุภัณฑ์ (3)  ปั๊มลม,บันได" → รายการชนิด */
function extractEquipmentTypes(text) {
  let t = text.replace(/ชื่อหรือชนิดครุภัณฑ์\s*\(3\)/, '').trim();
  if (!t) return [];
  return t
    .split(/[,،]/)
    .map((s) => s.replace(/^[\s.…]+/, '').replace(/[\s.…]+$/, '').trim())
    .filter(Boolean);
}

/**
 * หน่วยงาน (1): "ฝบพ./สบพ    สำนักส่งเสริมและพัฒนางานเทคนิค"
 * → { locationHint: "ฝบพ./สบพ", agency: "สำนักส่งเสริมและพัฒนางานเทคนิค" }
 * ถ้ามีข้อความเดียว → ทั้งหมดเป็น agency (location ใช้จากคอลัมน์ ใช้ประจำที่)
 */
function extractAgency(text) {
  const t = text.replace(/หน่วยงาน\s*\(1\)/, '').replace(/^[\s.…]+/, '').trim();
  if (!t) return { locationHint: null, agency: null };
  const parts = t.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { locationHint: parts[0], agency: parts.slice(1).join(' ') };
  }
  return { locationHint: null, agency: parts[0] || null };
}

/**
 * แกะไฟล์ .xlsx ทั้งหมด → รายการ record + warnings (ไม่เขียน DB)
 */
async function parseWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const records = [];
  const warnings = [];
  const sheets = [];

  for (const worksheet of workbook.worksheets) {
    if (!worksheet || worksheet.rowCount === 0) continue;
    let sheetsUsed = false;
    let inPage = false;
    let pageMeta = null;
    let current = null;
    let headerMode = false;

    const flush = () => {
      if (!current) return;
      const name = clean(current.name);
      const assetNumber = clean(current.assetNumber);
      if (!name) {
        warnings.push(`แถวใน "${worksheet.name}" แผ่นที่ ${current.sheet} ไม่มีชื่อครุภัณฑ์ — ข้าม`);
      } else if (!assetNumber) {
        warnings.push(`"${name.slice(0, 40)}" ไม่มีเลขที่หรือรหัสครุภัณฑ์ — ข้าม`);
      } else {
        records.push({
          ...current,
          name,
          assetNumber,
          status: statusFromRemarks(current.remarks),
        });
      }
      current = null;
    };

    for (let r = 1; r <= worksheet.rowCount; r += 1) {
      const row = worksheet.getRow(r);
      const colA = cellText(row.getCell(1));
      const text = typeof colA === 'string' ? colA : '';

      if (isPageStart(text)) {
        flush();
        inPage = true;
        headerMode = false;
        pageMeta = { sheet: worksheet.name, categories: [], equipmentTypes: [], agency: null, locationHint: null };
        sheetsUsed = true;
        continue;
      }
      if (!inPage) continue;
      if (isSignatureRow(text)) {
        flush();
        inPage = false;
        continue;
      }

      // ข้ามแถวระบบของฟอร์ม: "แผ่นที่ N" / "ส่วนราชการ กรมประชาสัมพันธ์"
      if (text.startsWith('แผ่นที่')) continue;
      if (rowTextsInclude(row, 'ส่วนราชการ')) continue;

      // แถวกลุ่มเลขช่อง "(4) (5) (6)..." — ไม่ใช่ข้อมูล
      if (isGroupRow(row)) {
        headerMode = false;
        continue;
      }

      // หัวตาราง: เริ่มที่แถว "วัน เดือน ปี" แล้วข้ามแถวต่อเนื่องที่ยังเป็นคำหัวตาราง
      if (isTableHeaderRow(text)) {
        headerMode = true;
        continue;
      }
      if (headerMode) {
        if (countHeaderKeywords(row) >= 2) continue;
        headerMode = false; // แถวนี้เป็นข้อมูลจริง — ประมวลผลต่อด้านล่าง
      }

      // หัวฟอร์ม: ประเภท (2) / ชนิด (3) / หน่วยงาน (1) — คอลัมน์ A ว่างหรือมีข้อความ
      const rowTexts = [];
      for (let c = 1; c <= 12; c += 1) {
        const t = cellText(row.getCell(c));
        rowTexts.push(typeof t === 'string' ? t : '');
      }
      const categoryCell = rowTexts.find((t) => t.includes('ประเภท') && t.includes('(2)'));
      const typeCell = rowTexts.find((t) => t.includes('ชื่อหรือชนิดครุภัณฑ์'));
      const agencyCell = rowTexts.find((t) => t.includes('หน่วยงาน') && t.includes('(1)'));
      if (categoryCell || typeCell || agencyCell) {
        if (categoryCell) pageMeta.categories = extractCategoryNames(categoryCell);
        if (typeCell) pageMeta.equipmentTypes = extractEquipmentTypes(typeCell);
        if (agencyCell) {
          const { locationHint, agency } = extractAgency(agencyCell);
          pageMeta.agency = agency;
          pageMeta.locationHint = locationHint;
        }
        continue;
      }

      const dateVal = parseCellDate(row.getCell(1));
      const code = clean(cellText(row.getCell(2)));
      const namePart = clean(cellText(row.getCell(3)));
      const anyData = rowTexts.some((t) => t);
      if (!anyData) continue;

      // แถวที่คอลัมน์ A มีวันที่ = เริ่มรายการใหม่เสมอ (แถวต่อเนื่องไม่มีวันที่ในคอลัมน์ A)
      // ปิดรายการเดิมก่อน — กันข้อมูลรายการถัดไป (เช่น เสาอากาศที่ไม่มีเลขครุภัณฑ์) ต่อท้ายรายการเดิม
      if (current && dateVal) {
        flush();
      }

      if (!current) {
        // เริ่มรายการใหม่: ต้องมีวันที่หรือเลขครุภัณฑ์
        if (!dateVal && !code && !namePart) continue;
        current = {
          sheet: worksheet.name,
          acquisitionDate: dateVal,
          assetNumber: code || '',
          name: namePart || '',
          serialNumber: clean(cellText(row.getCell(4))),
          price: parsePrice(row.getCell(5)),
          acquisitionMethod: clean(cellText(row.getCell(6))),
          documentRef: clean(cellText(row.getCell(7))),
          locationText: clean(cellText(row.getCell(8))),
          disbursementProof: clean(cellText(row.getCell(9))),
          changeDetails: clean(cellText(row.getCell(10))),
          changeDocumentRef: clean(cellText(row.getCell(11))),
          remarks: clean(cellText(row.getCell(12))),
          categories: pageMeta.categories,
          equipmentTypes: pageMeta.equipmentTypes,
          agency: pageMeta.agency,
          locationHint: pageMeta.locationHint,
        };
        continue;
      }

      // แถวต่อเนื่อง — เติมลงรายการเดิม (คอลัมน์ A มักว่าง แต่ cell G อาจมีวันที่ลว. เป็นส่วนของเอกสาร)
      // เซลล์ที่เป็นเครื่องหมาย " (หมายถึง เหมือนแถวบน) ไม่ต้องเติมซ้ำ
      if (code) current.assetNumber = `${current.assetNumber}${code}`;
      if (namePart) current.name = current.name ? `${current.name} ${namePart}` : namePart;
      const serialPart = clean(cellText(row.getCell(4)));
      if (serialPart) current.serialNumber = current.serialNumber ? `${current.serialNumber} ${serialPart}` : serialPart;
      const docPart = clean(cellText(row.getCell(7)));
      if (docPart) current.documentRef = current.documentRef ? `${current.documentRef} ${docPart}` : docPart;
      const locPart = clean(cellText(row.getCell(8)));
      if (locPart && locPart !== current.locationText) {
        current.locationText = current.locationText ? `${current.locationText} ${locPart}` : locPart;
      }
      const proofPart = clean(cellText(row.getCell(9)));
      if (proofPart) current.disbursementProof = current.disbursementProof ? `${current.disbursementProof} ${proofPart}` : proofPart;
      const changePart = clean(cellText(row.getCell(10)));
      if (changePart) current.changeDetails = current.changeDetails ? `${current.changeDetails} ${changePart}` : changePart;
      const changeDocPart = clean(cellText(row.getCell(11)));
      if (changeDocPart) current.changeDocumentRef = current.changeDocumentRef ? `${current.changeDocumentRef} ${changeDocPart}` : changeDocPart;
      const remarkPart = clean(cellText(row.getCell(12)));
      if (remarkPart) current.remarks = current.remarks ? `${current.remarks} ${remarkPart}` : remarkPart;
      if (!current.acquisitionDate && dateVal) current.acquisitionDate = dateVal;
      if (current.price == null) {
        const p = parsePrice(row.getCell(5));
        if (p != null) current.price = p;
      }
      if (!current.acquisitionMethod) {
        const m = clean(cellText(row.getCell(6)));
        if (m) current.acquisitionMethod = m;
      }
    }
    flush();
    if (sheetsUsed) sheets.push(worksheet.name);
  }

  if (records.length === 0) {
    const error = new Error(
      'ไม่พบข้อมูลแบบทะเบียนครุภัณฑ์ในไฟล์ — กรุณาตรวจสอบว่าเป็นไฟล์แบบทะเบียนครุภัณฑ์ (.xlsx) ตามฟอร์มกรมประชาสัมพันธ์'
    );
    error.statusCode = 400;
    throw error;
  }

  return { records, warnings, sheets };
}

/**
 * จับคู่/สร้างข้อมูลอ้างอิง (Category, EquipmentType, Location) ให้ครบก่อนเขียน Asset
 */
async function resolveReferences(records, context) {
  const createdRefs = { categories: [], equipmentTypes: [], locations: [] };

  for (const record of records) {
    // Category — match ตามชื่อ, ไม่พบ → สร้างใหม่ (code เว้นว่าง)
    if (record.categoryId) continue;
    const catName = (record.categories && record.categories[0]) || 'ไม่ระบุประเภท';
    let category = context.categoryCache.get(catName);
    if (!category) {
      category = await prisma.category.findFirst({ where: { name: catName } });
      if (!category) {
        category = await prisma.category.create({ data: { name: catName } });
        createdRefs.categories.push(catName);
      }
      context.categoryCache.set(catName, category);
    }
    record.categoryId = category.id;

    // EquipmentType — เลือกจากหัวฟอร์ม (3) โดยหาชื่อที่ปรากฏในชื่อครุภัณฑ์ก่อน
    if (record.equipmentTypeId) continue;
    const types = record.equipmentTypes && record.equipmentTypes.length
      ? record.equipmentTypes
      : ['ไม่ระบุชนิด'];
    const lowerName = record.name.toLowerCase();
    let chosen = types.find((t) => lowerName.includes(t.toLowerCase())) || types[0];
    let equipmentType = context.typeCache.get(chosen);
    if (!equipmentType) {
      equipmentType = await prisma.equipmentType.findFirst({ where: { name: chosen } });
      if (!equipmentType) {
        equipmentType = await prisma.equipmentType.create({ data: { name: chosen } });
        createdRefs.equipmentTypes.push(chosen);
      }
      context.typeCache.set(chosen, equipmentType);
    }
    record.equipmentTypeId = equipmentType.id;

    // Location — ใช้ค่า "ใช้ประจำที่" จากตารางเท่านั้น
    // ช่องที่เป็น `"` (ditto) หรือว่าง → "-" (แสดงเหมือนข้อมูลว่างของช่องอื่น ไม่เดาจากหัวฟอร์ม)
    if (record.locationId) continue;
    const locName = record.locationText || '-';
    let location = context.locationCache.get(locName);
    if (!location) {
      location = await prisma.location.findFirst({ where: { name: locName } });
      if (!location) {
        location = await prisma.location.create({
          data: {
            name: locName,
            agency: record.agency || record.locationHint || null,
          },
        });
        createdRefs.locations.push(locName);
      }
      context.locationCache.set(locName, location);
    }
    record.locationId = location.id;
  }

  return createdRefs;
}

/**
 * แกะข้อมูล (dry-run) — สำหรับหน้า preview ก่อนยืนยัน
 * @returns {{records, warnings, sheets, duplicates}}
 */
async function previewImport(buffer) {
  const { records, warnings, sheets } = await parseWorkbook(buffer);

  // ตรวจเลขครุภัณฑ์ซ้ำในไฟล์ (assetNumber ต้อง unique ใน DB)
  const seen = new Map();
  const duplicates = [];
  for (const record of records) {
    const existing = seen.get(record.assetNumber);
    if (existing) {
      duplicates.push(record.assetNumber);
      record.assetNumberSuffix = existing + 1;
      seen.set(record.assetNumber, existing + 1);
    } else {
      seen.set(record.assetNumber, 1);
    }
  }

  return { records, warnings, sheets, duplicates };
}

/**
 * แกะ + บันทึกลงฐานข้อมูลจริง (upsert ตาม assetNumber)
 */
async function commitImport(buffer) {
  const { records, warnings, sheets, duplicates } = await previewImport(buffer);

  const context = {
    categoryCache: new Map(),
    typeCache: new Map(),
    locationCache: new Map(),
  };
  const createdRefs = await resolveReferences(records, context);

  // เลขครุภัณฑ์ที่มีอยู่ใน DB ทั้งเลขฐานและเลขที่เคยเติม suffix (เช่น "...29915-2")
  const existingAssets = await prisma.asset.findMany({
    where: {
      OR: records.flatMap((r) => [
        { assetNumber: r.assetNumber },
        { assetNumber: { startsWith: `${r.assetNumber}-` } },
      ]),
    },
    select: { assetNumber: true },
  });
  const existingSet = new Set(existingAssets.map((a) => a.assetNumber));

  let created = 0;
  let updated = 0;
  const errors = [];

  for (const record of records) {
    const baseNumber = record.assetNumber;
    // เลขซ้ำในไฟล์: ลำดับที่ n ของเลขเดียวกัน → "-n" ตายตัว (เช่น ลำดับที่ 2 → "-2")
    // ทำให้ import ซ้ำหลายรอบได้ผลเหมือนเดิมเสมอ (idempotent) — รายการเดิมถูก update ไม่ใช่ create ซ้ำ
    let assetNumber = baseNumber;
    if (record.assetNumberSuffix) {
      assetNumber = `${baseNumber}-${record.assetNumberSuffix}`;
    }
    const data = {
      name: record.name,
      serialNumber: record.serialNumber,
      price: record.price != null ? record.price : null,
      acquisitionDate: record.acquisitionDate || null,
      acquisitionMethod: record.acquisitionMethod,
      documentRef: record.documentRef,
      disbursementProof: record.disbursementProof,
      changeDetails: record.changeDetails,
      changeDocumentRef: record.changeDocumentRef,
      remarks: record.remarks,
      status: record.status,
      categoryId: record.categoryId,
      equipmentTypeId: record.equipmentTypeId,
      locationId: record.locationId,
    };
    try {
      // upsert ทุกกรณี — เลขมีอยู่ → update, ไม่มี → create (ไม่มีทางชน unique constraint)
      const existing = existingSet.has(assetNumber);
      await prisma.asset.upsert({
        where: { assetNumber },
        update: data,
        create: { assetNumber, ...data },
      });
      if (existing) {
        updated += 1;
      } else {
        created += 1;
        existingSet.add(assetNumber);
      }
    } catch (error) {
      errors.push(`${assetNumber}: ${error.message}`);
    }
  }

  return {
    sheets,
    total: records.length,
    created,
    updated,
    errors,
    warnings,
    duplicates,
    createdReferences: createdRefs,
  };
}

module.exports = {
  parseWorkbook,
  previewImport,
  commitImport,
};
