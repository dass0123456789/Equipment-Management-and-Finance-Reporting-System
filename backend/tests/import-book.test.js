const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ExcelJS = require('exceljs');

// ใช้สำเนา DB จริง (dev.db) ในไฟล์ชั่วคราว — เทสต์จะไม่แตะ DB จริง
const DEV_DB = path.join(__dirname, '..', 'prisma', 'dev.db');
const TEST_DB = path.join(os.tmpdir(), `emfrs-import-${process.pid}.db`);
const hasDevDb = fs.existsSync(DEV_DB);
if (hasDevDb) fs.copyFileSync(DEV_DB, TEST_DB);
process.env.DATABASE_URL = `file:${TEST_DB.replace(/\\/g, '/')}`;
process.env.NODE_ENV = 'development';

const prisma = require('../src/utils/prisma');
const importService = require('../src/services/import.service');
const reportService = require('../src/services/register-report.service');

const SOURCE_DIR = path.join(__dirname, '..', 'templates', 'source');
const SOURCES = {
  1: '03 2568 สบร. (บำรุงรักษา) ส่วนที่ 1.xlsx',
  2: '04 2568 สบร. (บำรุงรักษา) ส่วนที่ 2.xlsx',
};
const EXPECTED = {
  1: { groups: 4, pages: 32, items: 88, placeholders: 4 },
  2: { groups: 2, pages: 39, items: 73, placeholders: 0 },
};

/** สร้าง workbook ฟอร์มทะเบียน 1 แผ่น ที่มีข้อมูล rowCount แถว (ไว้ทดสอบเพดาน 22 แถว) */
async function buildOverflowWorkbook(rowCount) {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet('1-1 ทดสอบ');
  ws.getCell('A1').value = 'แบบทะเบียนครุภัณฑ์';
  ws.getCell('A2').value = 'แผ่นที่ 1';
  ws.getCell('J2').value = 'ส่วนราชการ        กรมประชาสัมพันธ์';
  ws.getCell('A3').value = 'ประเภท (2)      ครุภัณฑ์สำนักงาน';
  ws.getCell('B4').value = '(4)';
  ws.getCell('D4').value = '(5)';
  ws.getCell('F4').value = '(6)';
  ws.getCell('G4').value = '(7)';
  ws.getCell('I4').value = '(8)';
  ws.getCell('J4').value = '(9)';
  ws.getCell('K4').value = '(10)';

  const header1 = [
    'วัน เดือน ปี', 'เลขที่หรือ', 'ยี่ห้อ ชนิด แบบ', 'หมายเลข', 'ราคาต่อ', 'วิธีการ',
    'เลขที่', 'ใช้ประจำที่', 'หลักฐาน', 'รายการ', 'เลขที่', 'หมายเหตุ',
  ];
  const header2 = [
    '', 'รหัส', 'ขนาดและลักษณะ', 'และทะเบียน', 'หน่วย(บาท)', 'ได้มา',
    'เอกสาร', '', 'การจ่าย', 'เปลี่ยนแปลง', 'เอกสาร', 'ผู้ใช้ครุภัณฑ์',
  ];
  header1.forEach((text, index) => { ws.getRow(5).getCell(index + 1).value = text; });
  header2.forEach((text, index) => { if (text) ws.getRow(6).getCell(index + 1).value = text; });

  for (let index = 0; index < rowCount; index += 1) {
    const row = 7 + index;
    ws.getRow(row).getCell(1).value = '1 ม.ค. 67';
    ws.getRow(row).getCell(2).value = `N-${String(index + 1).padStart(3, '0')}`;
    ws.getRow(row).getCell(3).value = `ครุภัณฑ์ทดสอบ ${index + 1}`;
    ws.getRow(row).getCell(5).value = '100.-';
  }
  ws.getRow(7 + rowCount).getCell(1).value = '(ลงชื่อ) ……… ประธานกรรมการ';

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test('preview: แผ่นที่มีข้อความเกิน 22 แถว → HTTP 422 พร้อมเลขแผ่น', async () => {
  const buffer = await buildOverflowWorkbook(23);
  await assert.rejects(
    () => importService.previewImport(buffer, { part: 1 }),
    (error) => {
      assert.equal(error.statusCode, 422);
      assert.deepEqual(error.pages, [1]);
      assert.match(error.message, /แผ่นที่ 1/);
      return true;
    }
  );
});

test(
  'import ไฟล์ต้นฉบับ 2 ส่วน → 6 กลุ่ม / 71 แผ่น / 161 placement และ export ได้จำนวนหน้าเท่าเดิม',
  { skip: !hasDevDb },
  async () => {
    for (const part of [1, 2]) {
      const buffer = await fs.promises.readFile(path.join(SOURCE_DIR, SOURCES[part]));

      const preview = await importService.previewImport(buffer, { part, replaceGroups: true });
      assert.equal(preview.book.part, part);
      assert.equal(preview.book.summary.groups, EXPECTED[part].groups);
      assert.equal(preview.book.summary.pages, EXPECTED[part].pages);
      assert.equal(preview.book.summary.placements, EXPECTED[part].items);
      assert.equal(preview.book.summary.placeholders, EXPECTED[part].placeholders);

      const result = await importService.commitImport(buffer, { part, replaceGroups: true });
      assert.equal(result.book.placementsCreated, EXPECTED[part].items);
      assert.equal(
        result.book.groupsCreated + result.book.groupsReplaced,
        EXPECTED[part].groups
      );
    }

    assert.equal(await prisma.registerGroup.count(), 6);
    assert.equal(await prisma.registerPlacement.count(), 161);
    assert.equal(
      await prisma.asset.count({ where: { assetNumber: { startsWith: 'BOOK-1-' } } }),
      4
    );

    // import ซ้ำโดยไม่ติ๊ก "แทนที่โครงเล่ม" → กลุ่มเดิมต้องเป็น keep และไม่เพิ่ม/ย้ายตำแหน่ง
    const bufferPart1 = await fs.promises.readFile(path.join(SOURCE_DIR, SOURCES[1]));
    const keepPreview = await importService.previewImport(bufferPart1, { part: 1, replaceGroups: false });
    assert.ok(keepPreview.book.groups.every((group) => group.action === 'keep'));
    await importService.commitImport(bufferPart1, { part: 1, replaceGroups: false });
    assert.equal(await prisma.registerPlacement.count(), 161);

    // เล่มที่ export ต้องได้กลุ่ม/แผ่นเท่าต้นฉบับ
    for (const part of [1, 2]) {
      const { stats } = await reportService.generateBookExcel({ part });
      assert.equal(stats.groups, EXPECTED[part].groups);
      assert.equal(stats.pages, EXPECTED[part].pages);
      assert.equal(stats.placements, EXPECTED[part].items);
    }
  }
);

test(
  'import ชีต "ตัดโอน" (part 3) → 1 กลุ่ม / 3 รายการ / บีบเลขแผ่น 1..N + ดึงผู้รับโอน',
  { skip: !hasDevDb },
  async () => {
    const buffer = await fs.promises.readFile(path.join(SOURCE_DIR, SOURCES[1]));

    const preview = await importService.previewImport(buffer, { part: 3, replaceGroups: true });
    assert.equal(preview.book.part, 3);
    assert.equal(preview.book.summary.groups, 1);
    assert.equal(preview.book.summary.placements, 3);
    assert.equal(preview.book.groups[0].label, 'ตัดโอน');
    assert.equal(preview.book.groups[0].pageStart, 1);
    assert.equal(preview.book.groups[0].pageEnd, 1);
    assert.equal(preview.book.groups[0].transferTo, 'สวก');

    const result = await importService.commitImport(buffer, { part: 3, replaceGroups: true });
    assert.equal(result.book.placementsCreated, 3);
    assert.equal(result.book.groupsCreated + result.book.groupsReplaced, 1);

    const groups = await prisma.registerGroup.findMany({ where: { part: 3 } });
    assert.equal(groups.length, 1);
    assert.equal(groups[0].transferTo, 'สวก');
    assert.equal(await prisma.registerPlacement.count({ where: { group: { part: 3 } } }), 3);

    // export ต้องได้ไฟล์ 05 + หัวเรื่องตัดโอนเฉพาะหน้าแรก + ไม่มีแถวประเภท (2)
    const { buffer: exported, filename, stats } = await reportService.generateBookExcel({
      part: 3,
      fiscalYear: 2568,
    });
    assert.equal(stats.groups, 1);
    assert.equal(stats.pages, 1);
    assert.equal(stats.placements, 3);
    assert.match(filename, /^05 2568 สบพ\. ตัดโอนให้ สวก\.xlsx$/);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(exported);
    const sheet = workbook.worksheets[0];
    assert.match(String(sheet.getCell('A1').value), /ตัดโอนให้ สวก/);
    // แถวที่ 3 ของเล่มตัดโอนหน้าแรก = แถวกลุ่มเลขช่อง (4)… ไม่ใช่แถวประเภท (2)
    assert.equal(sheet.getCell('B3').value, '(4)');
    assert.ok(!String(sheet.getCell('A3').value || '').includes('ประเภท'));

    // ทุกแผ่นมีแถว "ผู้ตรวจสอบ" (3 ช่อง) และหน้าแรกมีแถวกรรมการ
    const colA = [];
    sheet.eachRow((row) => colA.push(String(row.getCell(1).value || '')));
    assert.ok(colA.some((text) => text.includes('ผู้ตรวจสอบ')));
    assert.ok(colA.some((text) => text.includes('ประธานกรรมการ')));
  }
);

test.after(async () => {
  await prisma.$disconnect();
  if (hasDevDb) {
    try {
      fs.unlinkSync(TEST_DB);
    } catch {
      // ไฟล์อาจถูกล็อกอยู่ — ปล่อยให้ OS ลบเอง
    }
  }
});
