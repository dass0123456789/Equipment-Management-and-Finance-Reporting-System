const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');

const registerReportService = require('../src/services/register-report.service');
const { isPlaceholderAssetNumber } = require('../src/utils/assetNumber');

const asset = {
  assetNumber: '07-20102',
  name: 'วิทยุรับ-ส่ง',
  acquisitionDate: new Date('1989-12-19T00:00:00.000Z'),
};

test('isPlaceholderAssetNumber: รู้จักเฉพาะเลขตัวแทน BOOK-part-page-seq', () => {
  assert.equal(isPlaceholderAssetNumber('BOOK-1-21-1'), true);
  assert.equal(isPlaceholderAssetNumber(' BOOK-2-39-10 '), true);
  assert.equal(isPlaceholderAssetNumber('07-20102'), false);
  assert.equal(isPlaceholderAssetNumber('BOOK-เครื่อง'), false);
  assert.equal(isPlaceholderAssetNumber(null), false);
});

test('buildItemLines: มี layoutLines แต่ต้นฉบับไม่มีเลข → คอลัมน์ 2 เว้นว่าง', () => {
  const lines = registerReportService.buildItemLines({
    asset: { ...asset, assetNumber: 'BOOK-1-21-1' },
    layoutLines: JSON.stringify({ 3: ['วิทยุรับ-ส่ง'] }),
  });
  assert.deepEqual(lines['2'], []);
});

test('buildItemLines: layoutLines มีคีย์ 2 แต่ว่าง (ถูกล้างเพราะแก้เลข) → render เลขจาก DB', () => {
  const lines = registerReportService.buildItemLines({
    asset,
    layoutLines: JSON.stringify({ 2: [''], 3: ['วิทยุรับ-ส่ง'] }),
  });
  assert.deepEqual(lines['2'], ['07-20102']);
});

test('buildItemLines: เลขตัวแทน BOOK-… และคอลัมน์ 2 ถูกล้าง → ยังเว้นว่าง', () => {
  const lines = registerReportService.buildItemLines({
    asset: { ...asset, assetNumber: 'BOOK-1-3-1' },
    layoutLines: JSON.stringify({ 2: [], 3: ['วิทยุรับ-ส่ง'] }),
  });
  assert.deepEqual(lines['2'], []);
});

test('buildItemLines: layoutLines มีเลขเดิม → ใช้เลขเดิมจากต้นฉบับ', () => {
  const lines = registerReportService.buildItemLines({
    asset: { ...asset, assetNumber: '07-20102-2' }, // เลขซ้ำที่เติม suffix ใน DB
    layoutLines: JSON.stringify({ 2: ['07-20102'] }),
  });
  assert.deepEqual(lines['2'], ['07-20102']);
});

test('buildItemLines: ไม่มี layoutLines + เลขจริง → ใช้ assetNumber', () => {
  const lines = registerReportService.buildItemLines({ asset, layoutLines: null });
  assert.deepEqual(lines['2'], ['07-20102']);
});

test('buildItemLines: ไม่มี layoutLines + เลขตัวแทน BOOK-… → เว้นว่าง', () => {
  const lines = registerReportService.buildItemLines({
    asset: { ...asset, assetNumber: 'BOOK-2-39-5' },
    layoutLines: null,
  });
  assert.deepEqual(lines['2'], []);
});

test('render หน้า Excel: ไม่มีเซลล์ใดพิมพ์ BOOK-… ลงตาราง', async () => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('ทดสอบ');
  const page = {
    page: 1,
    placements: [
      {
        asset: { ...asset, assetNumber: 'BOOK-1-1-1' },
        layoutLines: JSON.stringify({ 3: ['รายการไม่มีเลข'] }),
      },
      {
        asset: { ...asset, assetNumber: '07-20102' },
        layoutLines: null,
      },
    ],
  };
  const styles = {
    title: [],
    page: [],
    category: [],
    group: [],
    header1: [],
    header2: [],
    data: [],
    signature: [],
  };

  registerReportService.buildPage(worksheet, 1, page, styles);
  const found = [];
  worksheet.eachRow((row) => {
    row.eachCell((cell) => {
      if (typeof cell.value === 'string' && cell.value.includes('BOOK-')) {
        found.push(`${cell.address}=${cell.value}`);
      }
    });
  });
  assert.deepEqual(found, []);
});
