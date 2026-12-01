/**
 * Register Asset Service — ตัวช่วยร่วมระหว่าง seed และ import
 *
 * รวมกติกาเดียวที่ทั้ง `prisma/seed-register.js` และ `services/import.service.js` ใช้:
 * - อ่านวันที่จากต้นฉบับ (ISO string จาก Excel Date / ข้อความไทย "19 ธ.ค. 32")
 * - จับคู่ Asset เดิมในฐานข้อมูล (digits → last-12 → ชื่อตรง → ชื่อ+ราคา)
 * - สร้าง/จับคู่ข้อมูลอ้างอิง (Category / EquipmentType / Location)
 * - แปลงรายการในเล่ม (item จาก parser) เป็นฟิลด์ Asset
 *
 * สำคัญ: ห้ามให้ seed กับ import มีกติกาแตกกัน — ทุกอย่างที่เกี่ยวกับการแมป Asset อยู่ที่นี่
 */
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

/** รหัสประเภทครุภัณฑ์ราชการ — เติมให้เฉพาะชื่อที่รู้จัก (ชื่ออื่นปล่อย null) */
const CATEGORY_CODE_BY_NAME = {
  ครุภัณฑ์สำนักงาน: '7440',
  ครุภัณฑ์ไฟฟ้าและวิทยุ: '7450',
  ครุภัณฑ์โฆษณาและเผยแพร่: '7460',
  ครุภัณฑ์คอมพิวเตอร์: '7470',
};

const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');
const normName = (value) => String(value ?? '').replace(/\s+/g, '').toLowerCase();
const normSpace = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

/** ค่า cell → ข้อความที่ใช้งานได้ ('-' และเครื่องหมาย ditto '"' ถือว่าว่าง) */
function cleanCell(text) {
  const value = String(text ?? '').trim();
  if (!value || value === '-' || /^["””']{1,2}$/.test(value)) return null;
  return value;
}

/** วันที่จากต้นฉบับ: ISO string (Excel Date) หรือข้อความไทย "19 ธ.ค. 32" */
function parseSourceDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  if (!text || text === '-') return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const match = /^(\d{1,2})\s+([^\d]+?)(\d{2,4})?\s*$/.exec(text);
  if (!match) return null;
  const day = Number.parseInt(match[1], 10);
  const monthToken = match[2].replace(/[\s.]+$/, '');
  const yearToken = match[3] || '';
  const month = THAI_MONTHS.find((entry) => entry.re.test(monthToken));
  if (!month || !yearToken) return null;
  let year = Number.parseInt(yearToken, 10);
  if (Number.isNaN(year)) return null;
  if (year < 100) year = year <= 69 ? 2500 + year : 2400 + year;
  else if (year < 2400) year += 543;
  const date = new Date(Date.UTC(year - 543, month.m - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

function categoryCodeForName(name) {
  return CATEGORY_CODE_BY_NAME[normSpace(name)] || null;
}

/** สถานะจากข้อความคอลัมน์ 12 เท่านั้น (แหล่งเดียวกับการไฮไลท์ "ชำรุด" ของ export) */
function statusFromRemarks(remarks) {
  const text = remarks || '';
  if (/ชำรุด|ทอดตลาด|จำหน่าย/.test(text)) return 'DISPOSED';
  if (/ส่งซ่อม|ซ่อม/.test(text)) return 'REPAIRING';
  return 'ACTIVE';
}

/** index สำหรับจับคู่ Asset เดิม */
function buildAssetIndex(assets) {
  const byDigits = new Map();
  const byLast12 = new Map();
  const list = assets.map((asset) => {
    const digits = digitsOf(asset.assetNumber);
    byDigits.set(digits, asset);
    if (digits.length >= 12) byLast12.set(digits.slice(-12), asset);
    return {
      asset,
      name: normName(asset.name),
      price: asset.price === null || asset.price === undefined ? null : Number(asset.price),
    };
  });
  return { byDigits, byLast12, list };
}

/** เลือก Asset เดิมที่ตรงกับ item (ไม่ซ้ำกับที่ใช้ไปแล้วในกลุ่มนั้น) */
function pickCandidate(index, item, usedAssetIds) {
  const isFree = (asset) => asset && !usedAssetIds.has(asset.id);
  const digits = item.digitsKey || '';

  if (digits) {
    const exact = index.byDigits.get(digits);
    if (isFree(exact)) return { asset: exact, method: 'assetNumber' };
    if (digits.length >= 12) {
      const byTail = index.byLast12.get(digits.slice(-12));
      if (isFree(byTail)) return { asset: byTail, method: 'assetNumber:last12' };
    }
  }

  const name = normName(item.name);
  if (name.length >= 8) {
    const exactName = index.list.find((entry) => entry.name === name && isFree(entry.asset));
    if (exactName) return { asset: exactName.asset, method: 'name' };
  }

  if (item.price && name.length >= 8) {
    const byPrice = index.list.find(
      (entry) =>
        isFree(entry.asset) &&
        entry.price !== null &&
        Math.abs(entry.price - item.price) < 0.01 &&
        entry.name.startsWith(name.slice(0, 12))
    );
    if (byPrice) return { asset: byPrice.asset, method: 'price+name' };
  }

  return null;
}

/** สร้างข้อมูลอ้างอิง (Category / EquipmentType / Location) แบบ cache ต่อ 1 ครั้งที่ import */
function createRefResolver(client = prisma) {
  const categories = new Map();
  const types = new Map();
  const locations = new Map();
  const created = { categories: [], equipmentTypes: [], locations: [] };

  async function resolveCategory(name) {
    const key = normSpace(name) || 'ไม่ระบุประเภท';
    if (!categories.has(key)) {
      const code = categoryCodeForName(key);
      let record = await client.category.findFirst({ where: { name: key } });
      if (!record) {
        record = await client.category.create({ data: { name: key, code } });
        created.categories.push(key);
      } else if (!record.code && code) {
        record = await client.category.update({ where: { id: record.id }, data: { code } });
      }
      categories.set(key, record);
    }
    return categories.get(key);
  }

  async function resolveType(name) {
    const key = normSpace(name) || 'ไม่ระบุชนิด';
    if (!types.has(key)) {
      let record = await client.equipmentType.findFirst({ where: { name: key } });
      if (!record) {
        record = await client.equipmentType.create({ data: { name: key } });
        created.equipmentTypes.push(key);
      }
      types.set(key, record);
    }
    return types.get(key);
  }

  async function resolveLocation(name, agency) {
    const key = normSpace(name) || '-';
    if (!locations.has(key)) {
      let record = await client.location.findFirst({ where: { name: key } });
      if (!record) {
        record = await client.location.create({ data: { name: key, agency: agency || null } });
        created.locations.push(key);
      } else if (!record.agency && agency) {
        record = await client.location.update({ where: { id: record.id }, data: { agency } });
      }
      locations.set(key, record);
    }
    return locations.get(key);
  }

  return { resolveCategory, resolveType, resolveLocation, created };
}

/** แปลง item (จาก register-parse) → ฟิลด์ Asset (ยังไม่รวม id ของข้อมูลอ้างอิง) */
function buildAssetFieldsFromItem(item) {
  const lines = item.lines || {};
  const joined = (column) => (lines[String(column)] || []).join(' ').trim();
  const first = (column) => (lines[String(column)] || [])[0] || '';

  const assetNumber = (lines['2'] || []).join('').trim();
  const name = joined(3) || assetNumber;
  const remarks = cleanCell(joined(12));

  return {
    assetNumber,
    name,
    serialNumber: cleanCell(joined(4)),
    price: item.price ?? null,
    acquisitionDate: parseSourceDate(item.dateRaw || item.dateText),
    acquisitionMethod: cleanCell(first(6)),
    documentRef: cleanCell(joined(7)),
    disbursementProof: cleanCell(joined(9)),
    changeDetails: cleanCell(joined(10)),
    changeDocumentRef: cleanCell(joined(11)),
    remarks,
    status: statusFromRemarks(remarks),
  };
}

/** รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ → เลขตัวแทนที่คงที่ (import ซ้ำได้ผลเดิม) */
function placeholderAssetNumber(part, page, indexInPage) {
  return `BOOK-${part}-${page}-${indexInPage + 1}`;
}

/** จำนวนบรรทัดที่รายการนี้กินในตาราง (ใช้ตรวจพื้นที่ 22 แถว/แผ่น) */
function itemLineCount(item) {
  let max = 1;
  for (let column = 2; column <= 12; column += 1) {
    const lines = (item.lines && item.lines[String(column)]) || [];
    if (lines.length > max) max = lines.length;
  }
  return max;
}

/** สร้าง Asset ใหม่จาก item + meta ของแผ่น (ใช้โดย seed และ import) */
async function createAssetFromItem(item, meta, resolver, client = prisma) {
  const fields = buildAssetFieldsFromItem(item);
  if (!fields.assetNumber) return null;

  const categoryName = (meta.categories && meta.categories[0]) || 'ไม่ระบุประเภท';
  const typeCandidates = meta.types || [];
  const lowerName = fields.name.toLowerCase();
  const typeName =
    typeCandidates.find((type) => lowerName.includes(type.toLowerCase())) ||
    typeCandidates[0] ||
    'ไม่ระบุชนิด';

  const category = await resolver.resolveCategory(categoryName);
  const equipmentType = await resolver.resolveType(typeName);
  const location = await resolver.resolveLocation(
    (item.lines && (item.lines['8'] || []).join(' ').trim()) || '-',
    meta.agency
  );

  return client.asset.create({
    data: {
      ...fields,
      custodian: null,
      categoryId: category.id,
      equipmentTypeId: equipmentType.id,
      locationId: location.id,
    },
  });
}

module.exports = {
  THAI_MONTHS,
  CATEGORY_CODE_BY_NAME,
  digitsOf,
  normName,
  normSpace,
  cleanCell,
  parseSourceDate,
  categoryCodeForName,
  statusFromRemarks,
  buildAssetIndex,
  pickCandidate,
  createRefResolver,
  buildAssetFieldsFromItem,
  placeholderAssetNumber,
  itemLineCount,
  createAssetFromItem,
};
