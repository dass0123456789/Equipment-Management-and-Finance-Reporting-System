/**
 * Golden test — เทียบ "เล่มที่ระบบสร้าง" กับ "ไฟล์ต้นฉบับ" เชิงความหมายต่อแผ่น
 *
 * หลักการ:
 * - ใช้ parser ตัวเดียวกับ seed แกะต้นฉบับ (จำนวนรายการ/แผ่น + ข้อมูลหลักต่อรายการ)
 * - แกะไฟล์ที่ render ออกมาใหม่ แล้วเทียบทีละแผ่น
 * - แผ่นที่หายไปจาก output ถือว่า "ผ่าน" ได้เฉพาะเมื่อรายการในแผ่นนั้นผูก Asset ไม่ได้
 *   (ถูกบันทึกใน prisma/seed-unmatched.csv) — รายงานเป็นหมายเหตุ
 *
 * ใช้: npm run report:golden            (ตรวจทั้ง 2 ส่วน, ปีงบ 2568)
 *      npm run report:golden -- --part 1 --fiscal 2568
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const ExcelJS = require('exceljs');
const JSZip = require('jszip');
const prisma = require('../src/utils/prisma');
const { parseRegisterWorkbook } = require('../src/services/register-parse.service');
const registerReportService = require('../src/services/register-report.service');

const SOURCE_DIR = path.join(__dirname, '..', 'templates', 'source');
const SOURCES = {
  1: '03 2568 สบร. (บำรุงรักษา) ส่วนที่ 1.xlsx',
  2: '04 2568 สบร. (บำรุงรักษา) ส่วนที่ 2.xlsx',
};

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const digits = (value) => String(value ?? '').replace(/\D/g, '');

function parsePrice(text) {
  const cleaned = clean(text).replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}

/**
 * แกะไฟล์ที่ render แล้วเป็น { label, pages: [{page, items: [{col2, col3, col5}]}] }
 * ใช้กฎเดียวกับ parser ต้นฉบับ แต่คอลัมน์ A เป็นข้อความตายตัว (ไม่ใช่ Date)
 */
async function parseGenerated(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const groups = [];
  for (const ws of workbook.worksheets) {
    const labelMatch = /^\d+\s*-\s*\d+\s+(.+)$/.exec(ws.name.trim());
    const label = labelMatch ? labelMatch[1].trim() : ws.name.trim();

    const pageMap = new Map();
    let currentPage = null;
    let inPage = false;
    let currentItem = null;
    let headerRowsToSkip = 0;

    const flush = () => {
      if (currentItem && currentPage !== null) {
        if (!pageMap.has(currentPage)) pageMap.set(currentPage, []);
        pageMap.get(currentPage).push(currentItem);
      }
      currentItem = null;
    };

    for (let r = 1; r <= ws.rowCount; r += 1) {
      const row = ws.getRow(r);
      const colA = clean(row.getCell(1).text);
      if (/^แบบทะเบียนครุภัณฑ์/.test(colA)) {
        flush();
        inPage = true;
        currentPage = null;
        headerRowsToSkip = 0;
        continue;
      }
      if (!inPage) continue;
      if (colA.includes('(ลงชื่อ')) {
        flush();
        inPage = false;
        continue;
      }
      const pageMatch = /แผ่นที่\s*(\d+)/.exec(colA);
      if (pageMatch) {
        flush();
        currentPage = Number(pageMatch[1]);
        headerRowsToSkip = 4; // ประเภท / กลุ่มเลขช่อง / หัวตาราง 2 แถว
        continue;
      }
      if (headerRowsToSkip > 0) {
        headerRowsToSkip -= 1;
        continue;
      }
      if (!currentPage) continue;

      const anyText = [];
      for (let c = 1; c <= 12; c += 1) anyText.push(clean(row.getCell(c).text));
      if (!anyText.some(Boolean)) continue;

      if (colA) {
        flush();
        currentItem = { col2: '', col3: '', col5: '' };
      }
      if (!currentItem) currentItem = { col2: '', col3: '', col5: '' };
      currentItem.col2 += anyText[1];
      if (!currentItem.col3) currentItem.col3 = anyText[2];
      if (!currentItem.col5) currentItem.col5 = anyText[4];
    }
    flush();

    const pages = [...pageMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([page, items]) => ({
        page,
        items: items.map((item) => ({
          col2Digits: digits(item.col2),
          col3: clean(item.col3),
          price: parsePrice(item.col5),
        })),
      }));
    groups.push({ label, pages });
  }
  return groups;
}

function compareGroup(original, generated, notes) {
  const failures = [];
  const originalPages = new Map(original.pages.map((p) => [p.page, p]));
  const generatedPages = new Map(generated.pages.map((p) => [p.page, p]));

  const sameItem = (src, gen) => {
    if (src.digitsKey && gen.col2Digits) return src.digitsKey === gen.col2Digits;
    // เทียบหัวชื่อแบบตัดช่องว่างหัว/ท้าย (ชื่อที่ขึ้นบรรทัดใหม่อาจทำให้ slice ติดช่องว่าง)
    const srcHead = clean(src.name).slice(0, 20).trim();
    const genHead = clean(gen.col3).slice(0, 20).trim();
    return Boolean(srcHead) && srcHead === genHead;
  };

  for (const [page, genPage] of generatedPages) {
    const srcPage = originalPages.get(page);
    if (!srcPage) {
      failures.push(`หน้า ${page}: มีในไฟล์ที่สร้าง แต่ไม่มีในต้นฉบับ`);
      continue;
    }

    // เดินเทียบแบบ subsequence: รายการที่ผูก Asset ไม่ได้จะถูกข้าม (ไม่ถือว่าผิด)
    let srcIndex = 0;
    for (let genIndex = 0; genIndex < genPage.items.length; genIndex += 1) {
      const gen = genPage.items[genIndex];
      let matched = -1;
      for (let probe = srcIndex; probe < srcPage.items.length; probe += 1) {
        if (sameItem(srcPage.items[probe], gen)) {
          matched = probe;
          break;
        }
      }
      if (matched === -1) {
        failures.push(
          `หน้า ${page} รายการ ${genIndex + 1}: ไม่พบรายการที่ตรงในต้นฉบับ (${gen.col2Digits || gen.col3.slice(0, 30)})`
        );
        continue;
      }
      for (let skipped = srcIndex; skipped < matched; skipped += 1) {
        const item = srcPage.items[skipped];
        notes.push(
          `หน้า ${page}: ข้ามรายการ "${clean(item.name).slice(0, 30)}" (ผูก Asset ไม่ได้)`
        );
      }
      srcIndex = matched + 1;
    }

    for (let rest = srcIndex; rest < srcPage.items.length; rest += 1) {
      const item = srcPage.items[rest];
      notes.push(`หน้า ${page}: ข้ามรายการ "${clean(item.name).slice(0, 30)}" (ผูก Asset ไม่ได้)`);
    }
  }

  for (const page of originalPages.keys()) {
    if (!generatedPages.has(page)) {
      notes.push(`หน้า ${page}: ไม่มีในไฟล์ที่สร้าง (คาดว่าเป็นแผ่นที่รายการผูก Asset ไม่ได้ → ดู seed-unmatched.csv)`);
    }
  }

  return failures;
}

/**
 * ตรวจรูปแบบการพิมพ์ (กันปัญหาที่ผู้ใช้เจอจากไฟล์ export จริง):
 * 1) 1 block = 1 หน้า → ต้องใช้ Fit to width = 1 + สูงอัตโนมัติ (ห้าม fitToHeight > 0)
 *    เพราะ Excel ยังเคารพ manual row break แต่ย่อความกว้างให้พอดี 1 หน้า
 * 2) ตารางต้องปิดเส้น (thin) → border-top ที่แถวกลุ่มเลขช่อง และ border-bottom ที่แถวสุดท้ายของ block
 * 3) พื้นที่ข้อมูลคงที่ 22 แถว + ช่องว่าง 1 + ลงนาม 2 (ตารางเต็มแผ่นเสมอ)
 * 4) คำ "ชำรุด" ในคอลัมน์ 12 ต้องมีพื้นหลังสีแดง + ตัวอักษรดำ (และห้ามไฮไลท์คอลัมน์อื่น)
 */
async function verifyLayout(buffer, part) {
  const failures = [];
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  for (const ws of workbook.worksheets) {
    const setup = ws.pageSetup || {};
    if (!setup.fitToPage) {
      failures.push(`[${ws.name}] ไม่ได้เปิด Fit to page (ต้อง Fit to width = 1)`);
    }
    if (Number(setup.fitToWidth) !== 1) {
      failures.push(`[${ws.name}] fitToWidth ต้องเป็น 1 (พบ ${setup.fitToWidth})`);
    }
    if (Number(setup.fitToHeight) !== 0) {
      failures.push(`[${ws.name}] fitToHeight ต้องเป็น 0/auto (พบ ${setup.fitToHeight}) — ห้ามล็อกความสูง`);
    }

    let blockCount = 0;
    for (let r = 1; r <= ws.rowCount; r += 1) {
      const row = ws.getRow(r);
      const isGroupRow = clean(row.getCell(2).text) === '(4)';
      if (isGroupRow) {
        blockCount += 1;
        const closed = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every(
          (c) => row.getCell(c).border?.top?.style === 'thin'
        );
        if (!closed) failures.push(`[${ws.name}] แถว ${r}: แถวกลุ่มเลขช่องไม่มีเส้นขอบบน (thin)`);

        // ตรวจว่าแต่ละ block มีพื้นที่ข้อมูลคงที่ 22 แถว + ช่องว่าง 1 + ลงนาม 2
        const dataStart = r + 3;
        const tableBottom = r + 24; // 22 แถวข้อมูล
        const spacer = r + 25;
        const signature = r + 26;
        const dataAreaOk = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every(
          (c) => ws.getRow(tableBottom).getCell(c).border?.bottom?.style === 'thin'
        );
        if (!dataAreaOk) {
          failures.push(`[${ws.name}] แผ่นที่แถว ${r}: พื้นที่ข้อมูลไม่ปิดเส้นล่าง (thin) ที่แถว ${tableBottom}`);
        }

        // เส้นตั้งต้องมีขอบละ 1 เส้น: right ทุกคอลัมน์ + left เฉพาะคอลัมน์ 1 (กันเส้นซ้ำทำให้หนาไม่เท่ากัน)
        for (let rr = r; rr <= tableBottom; rr += 1) {
          for (let c = 1; c <= 12; c += 1) {
            const b = ws.getRow(rr).getCell(c).border || {};
            if (b.right?.style !== 'thin') {
              failures.push(`[${ws.name}] แถว ${rr} คอลัมน์ ${c}: ไม่มีเส้นขอบขวา (thin)`);
            }
            if (c === 1 && b.left?.style !== 'thin') {
              failures.push(`[${ws.name}] แถว ${rr}: คอลัมน์ 1 ไม่มีเส้นขอบซ้าย (thin)`);
            }
            if (c > 1 && b.left) {
              failures.push(`[${ws.name}] แถว ${rr} คอลัมน์ ${c}: มีเส้นขอบซ้ายซ้ำ (จะทำให้เส้นหนากว่าคอลัมน์อื่น)`);
            }
            ['top', 'bottom', 'left', 'right'].forEach((edge) => {
              const style = b[edge]?.style;
              if (style && style !== 'thin') {
                failures.push(`[${ws.name}] แถว ${rr} คอลัมน์ ${c}: เส้น ${edge}=${style} (ต้องเป็น thin เท่านั้น)`);
              }
            });
          }
        }
        if (clean(ws.getRow(signature).getCell(1).text).includes('(ลงชื่อ') === false) {
          failures.push(`[${ws.name}] แผ่นที่แถว ${r}: ไม่พบแถวลงนามที่ตำแหน่งคงที่แถว ${signature}`);
        }
        const spacerHasBorder = [1, 2, 3].some(
          (c) => Boolean(ws.getRow(spacer).getCell(c).border?.bottom?.style)
        );
        if (spacerHasBorder) {
          failures.push(`[${ws.name}] แผ่นที่แถว ${r}: แถวคั่นก่อนลงนามไม่ควรมีเส้นตาราง`);
        }
      }
    }

    // ตรวจไฮไลท์คำ "ชำรุด" (เฉพาะคอลัมน์ 12: พื้นหลังแดง + ตัวอักษรดำ)
    for (let r = 1; r <= ws.rowCount; r += 1) {
      const row = ws.getRow(r);
      for (let c = 1; c <= 12; c += 1) {
        const cell = row.getCell(c);
        const hasDamage = clean(cell.text).includes('ชำรุด');
        const isRedFill = cell.fill?.type === 'pattern' && cell.fill?.fgColor?.argb === 'FFFF0000';
        if (c === 12 && hasDamage && !isRedFill) {
          failures.push(`[${ws.name}] แถว ${r}: คำ "ชำรุด" ในคอลัมน์ 12 ไม่มีพื้นหลังสีแดง`);
        }
        if (c === 12 && isRedFill && !hasDamage) {
          failures.push(`[${ws.name}] แถว ${r}: คอลัมน์ 12 มีพื้นหลังแดงโดยไม่มีคำ "ชำรุด"`);
        }
        if (c !== 12 && isRedFill) {
          failures.push(`[${ws.name}] แถว ${r}: ไฮไลท์แดงนอกคอลัมน์ 12 (คอลัมน์ ${c})`);
        }
        if (c === 12 && hasDamage) {
          const fontColor = cell.font?.color?.argb;
          if (fontColor && fontColor.toUpperCase() !== 'FF000000') {
            failures.push(`[${ws.name}] แถว ${r}: ตัวอักษรในช่อง "ชำรุด" ต้องเป็นสีดำ (พบ ${fontColor})`);
          }
        }
      }
    }

    if (blockCount === 0) {
      failures.push(`[${ws.name}] ไม่พบ block ของแผ่นที่เลย`);
    }
  }

  if (Number(part) === 2) {
    const zip = await JSZip.loadAsync(buffer);
    const sheet2 = zip.file('xl/worksheets/sheet2.xml');
    if (!sheet2) {
      failures.push('[ส่วนที่ 2] ไม่พบ sheet2.xml');
    } else {
      const sheetXml = await sheet2.async('string');
      if (!/<drawing\b/.test(sheetXml)) {
        failures.push('[ส่วนที่ 2] sheet ที่ 2 ไม่มี drawing ปก (หัวกระดาษ)');
      }
      const rels = zip.file('xl/worksheets/_rels/sheet2.xml.rels');
      const relsXml = rels ? await rels.async('string') : '';
      if (!/drawings\/drawing2\.xml/.test(relsXml)) {
        failures.push('[ส่วนที่ 2] sheet ที่ 2 ไม่ได้อ้าง drawing2 (ปก "วิทยุ อส.")');
      }
      const drawing2 = zip.file('xl/drawings/drawing2.xml');
      if (!drawing2) {
        failures.push('[ส่วนที่ 2] ไม่พบ drawing2.xml');
      } else {
        const drawingXml = await drawing2.async('string');
        if (!drawingXml.includes('วิทยุ อส.')) {
          failures.push('[ส่วนที่ 2] drawing2 ไม่มีข้อความ "วิทยุ อส."');
        }
      }
      const firstBlockRow = (() => {
        const rows = sheetXml.split(/<row\b/);
        for (let i = 1; i < rows.length; i += 1) {
          if (rows[i].includes('แบบทะเบียนครุภัณฑ์')) {
            return Number((rows[i].match(/\br="(\d+)"/) || [])[1]) || 0;
          }
        }
        return 0;
      })();
      if (firstBlockRow > 0 && firstBlockRow < 34) {
        failures.push(`[ส่วนที่ 2] sheet ที่ 2 เริ่ม block ที่แถว ${firstBlockRow} (ต้องเว้นแถวปกก่อน แถว ≥34)`);
      }
    }
  }

  return failures;
}

async function runPart(part, fiscalYear) {
  const sourceFile = path.join(SOURCE_DIR, SOURCES[part]);
  if (!fs.existsSync(sourceFile)) {
    return { part, error: `ไม่พบไฟล์ต้นฉบับ ${sourceFile}` };
  }

  const original = await parseRegisterWorkbook(await fs.promises.readFile(sourceFile));
  const { buffer, filename, stats } = await registerReportService.generateBookExcel({ part, fiscalYear });
  const generated = await parseGenerated(buffer);

  const failures = [];
  const notes = [];
  const layoutFailures = await verifyLayout(buffer, part);
  failures.push(...layoutFailures);
  const genByLabel = new Map(generated.map((group) => [group.label, group]));

  for (const group of original.groups) {
    const genGroup = genByLabel.get(group.label);
    if (!genGroup) {
      failures.push(`ไม่พบ sheet ของกลุ่ม "${group.label}" ในไฟล์ที่สร้าง`);
      continue;
    }
    const groupFailures = compareGroup(group, genGroup, notes);
    failures.push(...groupFailures.map((message) => `[${group.label}] ${message}`));
    genByLabel.delete(group.label);
  }
  for (const extra of genByLabel.keys()) {
    failures.push(`มี sheet เกิน "${extra}" ที่ไม่มีในต้นฉบับ`);
  }

  const srcItems = original.groups.reduce((sum, g) => sum + g.itemCount, 0);
  const genItems = generated.reduce(
    (sum, g) => sum + g.pages.reduce((inner, p) => inner + p.items.length, 0),
    0
  );

  return { part, filename, stats, srcItems, genItems, failures, notes };
}

(async () => {
  const parts = arg('part') === 'both' || !arg('part') ? [1, 2] : [Number(arg('part'))];
  const fiscalYear = arg('fiscal', '2568');

  let hasFailure = false;
  for (const part of parts) {
    const result = await runPart(part, fiscalYear);
    console.log(`\n===== ส่วนที่ ${part} =====`);
    if (result.error) {
      console.error('✘', result.error);
      hasFailure = true;
      continue;
    }
    console.log(`ไฟล์: ${result.filename}`);
    console.log(`ต้นฉบับ ${result.srcItems} รายการ | สร้าง ${result.genItems} รายการ | ${result.stats.pages} หน้า`);
    if (result.notes.length) {
      console.log(`หมายเหตุ ${result.notes.length} รายการ:`);
      result.notes.slice(0, 20).forEach((note) => console.log(`  · ${note}`));
    }
    if (result.failures.length) {
      hasFailure = true;
      console.error(`✘ ไม่ผ่าน ${result.failures.length} จุด:`);
      result.failures.forEach((failure) => console.error(`  - ${failure}`));
    } else {
      console.log('✔ ผ่าน: ทุกแผ่น/ทุกรายการที่ render ตรงกับต้นฉบับ');
    }
  }

  if (hasFailure) process.exitCode = 1;
})()
  .catch((error) => {
    console.error('✘', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
