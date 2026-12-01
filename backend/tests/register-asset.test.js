const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');

// ตั้งค่า DATABASE_URL ก่อน require service (PrismaClient อ่าน env ตอนสร้าง)
process.env.DATABASE_URL = `file:${path
  .join(os.tmpdir(), `emfrs-unit-${process.pid}.db`)
  .replace(/\\/g, '/')}`;

const {
  parseSourceDate,
  cleanCell,
  statusFromRemarks,
  categoryCodeForName,
  placeholderAssetNumber,
  itemLineCount,
  buildAssetFieldsFromItem,
} = require('../src/services/register-asset.service');

test('parseSourceDate: ข้อความไทย พ.ศ. 2 หลัก', () => {
  const date = parseSourceDate('19 ธ.ค. 32');
  assert.equal(date.toISOString().slice(0, 10), '1989-12-19'); // 2532 พ.ศ. = 1989 ค.ศ.
});

test('parseSourceDate: ข้อความไทยไม่มีช่องว่างก่อนปี', () => {
  const date = parseSourceDate('1 ต.ค.2539');
  assert.equal(date.toISOString().slice(0, 10), '1996-10-01');
});

test('parseSourceDate: ISO string จาก Excel Date', () => {
  const date = parseSourceDate('2013-01-15T00:00:00.000Z');
  assert.equal(date.toISOString().slice(0, 10), '2013-01-15');
});

test('parseSourceDate: ค่าที่ไม่ใช่วันที่คืน null', () => {
  assert.equal(parseSourceDate(''), null);
  assert.equal(parseSourceDate('-'), null);
  assert.equal(parseSourceDate('15/01/2567'), null);
});

test('cleanCell: ค่าว่าง / dash / เครื่องหมาย ditto ถือว่าว่าง', () => {
  assert.equal(cleanCell(''), null);
  assert.equal(cleanCell('  '), null);
  assert.equal(cleanCell('-'), null);
  assert.equal(cleanCell('"'), null);
  assert.equal(cleanCell('”'), null);
  assert.equal(cleanCell('07-20102'), '07-20102');
});

test('statusFromRemarks: ใช้คอลัมน์ 12 เท่านั้น', () => {
  assert.equal(statusFromRemarks('ชำรุดรอจำหน่าย'), 'DISPOSED');
  assert.equal(statusFromRemarks('ส่งซ่อม'), 'REPAIRING');
  assert.equal(statusFromRemarks('ใช้งานปกติ'), 'ACTIVE');
  assert.equal(statusFromRemarks(''), 'ACTIVE');
  assert.equal(statusFromRemarks(null), 'ACTIVE');
});

test('categoryCodeForName: เติมรหัสเฉพาะ 4 ประเภทที่รู้จัก', () => {
  assert.equal(categoryCodeForName('ครุภัณฑ์สำนักงาน'), '7440');
  assert.equal(categoryCodeForName('ครุภัณฑ์ไฟฟ้าและวิทยุ'), '7450');
  assert.equal(categoryCodeForName('ครุภัณฑ์โฆษณาและเผยแพร่'), '7460');
  assert.equal(categoryCodeForName('ครุภัณฑ์คอมพิวเตอร์'), '7470');
  assert.equal(categoryCodeForName('ครุภัณฑ์สินทรัพย์ไม่มีตัวตน'), null);
  assert.equal(categoryCodeForName('  ครุภัณฑ์สำนักงาน  '), '7440');
});

test('placeholderAssetNumber: คงที่ตามกลุ่ม/แผ่น/ลำดับ', () => {
  assert.equal(placeholderAssetNumber(1, 7, 0), 'BOOK-1-7-1');
  assert.equal(placeholderAssetNumber(2, 39, 4), 'BOOK-2-39-5');
});

test('itemLineCount: ใช้จำนวนบรรทัดมากที่สุดของคอลัมน์ 2–12', () => {
  assert.equal(itemLineCount({ lines: { 3: ['ก'] } }), 1);
  assert.equal(itemLineCount({ lines: { 2: ['a', 'b'], 3: ['x'] } }), 2);
  assert.equal(itemLineCount({ lines: {} }), 1);
});

test('buildAssetFieldsFromItem: แปลงคอลัมน์เป็นฟิลด์ Asset', () => {
  const fields = buildAssetFieldsFromItem({
    price: 9650,
    dateRaw: '1989-12-19T00:00:00.000Z',
    lines: {
      2: ['07-20102'],
      3: ['วิทยุรับ-ส่ง', 'YAESU 5 วัตต์'],
      4: ['2D590371'],
      6: ['ตกลงราคา'],
      7: ['ใบสั่งซื้อที่ 1/2535'],
      9: ['-'],
      12: ['ชำรุด'],
    },
  });
  assert.equal(fields.assetNumber, '07-20102');
  assert.equal(fields.name, 'วิทยุรับ-ส่ง YAESU 5 วัตต์');
  assert.equal(fields.serialNumber, '2D590371');
  assert.equal(fields.price, 9650);
  assert.equal(fields.acquisitionDate.toISOString().slice(0, 10), '1989-12-19');
  assert.equal(fields.disbursementProof, null);
  assert.equal(fields.remarks, 'ชำรุด');
  assert.equal(fields.status, 'DISPOSED');
});
