/**
 * Register Report Service — สร้างไฟล์ .xlsx "แบบทะเบียนครุภัณฑ์" จากโครงเล่มใน DB
 *
 * หลักการ:
 * - 1 RegisterGroup = 1 worksheet (ชื่อ "{pageStart}-{pageEnd} {label}")
 * - 1 แผ่นที่ = 1 block (6 แถวหัว + แถวข้อมูล + 2 แถวลงนาม) + manual row break
 * - 1 รายการกินหลายแถวได้ (ใช้ layoutLines จากต้นฉบับ หรือ wrap จากข้อความใน DB)
 * - เลขแผ่นที่มาจาก DB เท่านั้น (ห้าม renumber)
 * - หน้าที่ไม่มีรายการเหลือ (เช่น export ย้อนปี) → ข้าม
 */
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const prisma = require('../utils/prisma');
const { resolveFiscalYear } = require('../utils/fiscalYear');
const { isPlaceholderAssetNumber } = require('../utils/assetNumber');

const TEMPLATE_FILE = path.join(__dirname, '..', '..', 'templates', 'asset-register-template.xlsx');
const COLUMN_COUNT = 12;
const PRINT_COLUMNS = 17; // A:Q (merge แถวลงนาม)
const COVER_ROWS = 28; // แถวว่างสำหรับกรอบข้อความปก (drawing1)
const RADIO_COVER_ROWS = 33; // ปกย่อย "วิทยุ อส." (drawing2) — ต้นฉบับเว้น 33 แถว
const COVER_ROW_HEIGHT = 18.75; // ความสูงแถวปก (ให้ปกจบใน 1 หน้าเมื่อพิมพ์)
const FIRST_BLOCK_ROW = COVER_ROWS + 1; // 29 (template เดิม)

// ความสูง (pt) ตามต้นฉบับ
const LINE_PT = 18.75; // 1 บรรทัดข้อมูล
const ROW_HEIGHTS = {
  title: 24,
  page: 18.75,
  category: 24.75,
  group: 18.75,
  header1: 18.75,
  header2: 18.75,
  signature: 24,
};
// พื้นที่ข้อมูลของ 1 แผ่น (A4 นอน, margin ต้นแบบ, fit-to-width ~89%)
// 544.25pt (พิมพ์ได้) ÷ 0.89 ≈ 611.5pt → หักหัว 6 แถว 123.75 + ช่องว่าง 1 แถว 18.75 + ลงนาม 48
// เหลือ ~421pt → 22 แถวข้อมูล × 18.75pt = 412.5pt → ตารางเต็มแผ่นพอดี
const DATA_ROWS_PER_PAGE = 22;
const SPACER_ROWS = 1; // แถวว่างไม่มีเส้นตารางก่อนแถวลงนาม
const PAGE_BODY_PT = DATA_ROWS_PER_PAGE * LINE_PT;

const COLUMN_WIDTHS = [11, 18.86, 31, 10.71, 13.14, 11.71, 14, 11, 8.71, 9.29, 9.86, 13.57];

const TITLE_TEXT = 'แบบทะเบียนครุภัณฑ์';
const TRANSFER_PART = 3; // เล่มตัดโอน (ไฟล์ 05)
const TRANSFER_TITLE_PREFIX = 'แบบทะเบียนครุภัณฑ์ สบพ. ตัดโอนให้';
const TRANSFER_TITLE_FALLBACK = 'แบบทะเบียนครุภัณฑ์ สบพ. ตัดโอน';
const AGENCY_TEXT = 'ส่วนราชการ        กรมประชาสัมพันธ์';
const TABLE_HEADER_LINE_1 = [
  'วัน เดือน ปี',
  'เลขที่หรือ',
  'ยี่ห้อ ชนิด แบบ',
  'หมายเลข',
  'ราคาต่อ',
  'วิธีการ',
  'เลขที่',
  'ใช้ประจำที่',
  'หลักฐาน',
  'รายการ',
  'เลขที่',
  'หมายเหตุ',
];
const TABLE_HEADER_LINE_2 = [
  '',
  'รหัส',
  'ขนาดและลักษณะ',
  'และทะเบียน',
  'หน่วย(บาท)',
  'ได้มา',
  'เอกสาร',
  '',
  'การจ่าย',
  'เปลี่ยนแปลง',
  'เอกสาร',
  'ผู้ใช้ครุภัณฑ์',
];
const GROUP_NUMBERS = { 2: '(4)', 4: '(5)', 6: '(6)', 7: '(7)', 9: '(8)', 10: '(9)', 11: '(10)' };

const SIGNATURE_LINE_1 =
  '    (ลงชื่อ) ……..……………….....……….. ประธานกรรมการ   (ลงชื่อ).........................................กรรมการ   (ลงชื่อ)........................................กรรมการ   ';
const SIGNATURE_LINE_2 =
  '    (ลงชื่อ) ……..….....……………………..กรรมการและเลขานุการ   (ลงชื่อ).........................................กรรมการและผู้ช่วยเลขานุการ  ';
// แถวลงนาม "ผู้ตรวจสอบ" ของเล่มตัดโอน (3 ช่อง ท้ายทุกแผ่น)
const EXAMINER_TEXT = '(ลงชื่อ) ……..……………………….. ผู้ตรวจสอบ';

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

const clone = (value) => (value === undefined || value === null ? value : JSON.parse(JSON.stringify(value)));

/** ความกว้างโดยประมาณของอักขระ (หน่วย = ความกว้างคอลัมน์ Excel) */
function charWidth(char) {
  const code = char.codePointAt(0);
  if (code === 32) return 0.5;
  if (code < 128) return 0.55;
  // สระ/วรรณยุกต์ไทยที่ไม่กินความกว้าง
  if ((code >= 0x0e31 && code <= 0x0e3a) || (code >= 0x0e47 && code <= 0x0e4e)) return 0;
  return 1;
}

/** ตัดข้อความเป็นหลายบรรทัดตามความกว้างคอลัมน์ (ภาษาไทยไม่มีช่องว่าง → ตัดกลางคำได้) */
function wrapText(text, width) {
  const source = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!source) return [];
  const lines = [];
  let current = '';
  let currentWidth = 0;

  for (const char of source) {
    const cw = charWidth(char);
    if (currentWidth + cw > width && current.trim() !== '') {
      const lastSpace = current.lastIndexOf(' ');
      if (lastSpace > 0 && current.length - lastSpace <= 12) {
        lines.push(current.slice(0, lastSpace).trim());
        current = current.slice(lastSpace + 1);
        currentWidth = [...current].reduce((sum, ch) => sum + charWidth(ch), 0);
      } else {
        lines.push(current.trim());
        current = '';
        currentWidth = 0;
      }
    }
    current += char;
    currentWidth += cw;
  }
  if (current.trim()) lines.push(current.trim());
  return lines.length ? lines : [];
}

class RegisterReportService {
  formatThaiDateShort(date) {
    if (!date) return '';
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    const day = d.getUTCDate();
    const month = THAI_MONTHS_SHORT[d.getUTCMonth()];
    const year = String(d.getUTCFullYear() + 543).slice(-2);
    return `${day} ${month} ${year}`;
  }

  formatPriceLiteral(price) {
    if (price === undefined || price === null || price === '') return '';
    const value = Number(price);
    if (!Number.isFinite(value)) return '';
    const hasSatang = Math.round(value * 100) % 100 !== 0;
    if (hasSatang) {
      return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return `${value.toLocaleString('en-US')}.-`;
  }

  /** อ่าน layoutLines (JSON) เป็น object ของคอลัมน์ → หลายบรรทัด */
  parseLayoutLines(raw) {
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  /** คำนวณบรรทัดของแต่ละคอลัมน์ในรายการเดียว */
  buildItemLines(placement) {
    const asset = placement.asset;
    const stored = this.parseLayoutLines(placement.layoutLines);
    // "ต้นฉบับคือความจริง": ถ้ามี layoutLines แล้วต้นฉบับไม่มีคีย์คอลัมน์ 2 → เว้นว่าง
    // ถ้าคีย์ 2 มีอยู่แต่ไม่มีข้อความ (ถูกล้างเพราะแก้เลขครุภัณฑ์) → render เลขใหม่จาก DB
    // ถ้าไม่มี layoutLines เลย (ข้อมูลสร้างเอง) → ใช้ assetNumber เว้นแต่เป็นเลขตัวแทน BOOK-…
    const hasStoredLayout = Boolean(placement.layoutLines && String(placement.layoutLines).trim());
    const hasStoredNumberKey = Object.prototype.hasOwnProperty.call(stored, '2');
    const fallbackAssetNumber =
      !hasStoredLayout || hasStoredNumberKey
        ? isPlaceholderAssetNumber(asset.assetNumber)
          ? null
          : asset.assetNumber || null
        : null;

    const fallback = {
      1: [this.formatThaiDateShort(asset.acquisitionDate) || '-'],
      2: fallbackAssetNumber ? [fallbackAssetNumber] : [],
      3: wrapText(asset.name || '-', COLUMN_WIDTHS[2]),
      4: [asset.serialNumber || '-'],
      5: [this.formatPriceLiteral(asset.price) || '-'],
      6: [asset.acquisitionMethod || '-'],
      7: [asset.documentRef || '-'],
      8: [asset.location?.name || '-'],
      9: [asset.disbursementProof || '-'],
      10: [asset.changeDetails || '-'],
      11: [asset.changeDocumentRef || '-'],
      12: [[asset.remarks, asset.custodian].filter(Boolean).join(' ') || '-'],
    };

    const lines = {};
    for (let column = 1; column <= COLUMN_COUNT; column += 1) {
      const key = String(column);
      const storedLines = Array.isArray(stored[key]) ? stored[key].filter((line) => String(line).trim() !== '') : [];
      lines[key] = storedLines.length ? storedLines : fallback[column];
    }
    return lines;
  }

  /** ดึงข้อมูลเล่มจาก DB */
  async getBook({ part, fiscalYear }) {
    const resolvedFiscalYear = resolveFiscalYear(fiscalYear);
    const groups = await prisma.registerGroup.findMany({
      where: { part: Number(part) },
      orderBy: [{ orderIndex: 'asc' }, { pageStart: 'asc' }],
      include: {
        placements: {
          orderBy: [{ page: 'asc' }, { orderInPage: 'asc' }],
          include: {
            asset: { include: { category: true, equipmentType: true, location: true } },
          },
        },
      },
    });

    let cutoff = null;
    if (resolvedFiscalYear) {
      const gregorianYear = resolvedFiscalYear - 543;
      cutoff = new Date(Date.UTC(gregorianYear, 8, 30, 23, 59, 59, 999));
    }

    return {
      fiscalYear: resolvedFiscalYear,
      part: Number(part),
      groups: groups.map((group) => {
        const eligible = group.placements.filter((placement) => {
          if (!cutoff) return true;
          const date = placement.asset.acquisitionDate;
          return !date || new Date(date) <= cutoff;
        });
        const pages = new Map();
        for (const placement of eligible) {
          if (!pages.has(placement.page)) pages.set(placement.page, []);
          pages.get(placement.page).push(placement);
        }
        return {
          id: group.id,
          label: group.label,
          pageStart: group.pageStart,
          pageEnd: group.pageEnd,
          coverTitle: group.coverTitle,
          transferTo: group.transferTo || null,
          pages: [...pages.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([page, placements]) => ({ page, placements })),
        };
      }),
    };
  }

  /** เก็บสไตล์จาก block แรกของ template */
  captureTemplateStyles(worksheet) {
    const cellStyle = (row, column) => {
      const cell = worksheet.getCell(row, column);
      return {
        font: clone(cell.font),
        fill: clone(cell.fill),
        border: clone(cell.border),
        alignment: clone(cell.alignment),
        numFmt: cell.numFmt,
      };
    };
    const rowStyles = (row) => Array.from({ length: COLUMN_COUNT }, (_, index) => cellStyle(row, index + 1));

    return {
      title: rowStyles(FIRST_BLOCK_ROW),
      page: rowStyles(FIRST_BLOCK_ROW + 1),
      category: rowStyles(FIRST_BLOCK_ROW + 2),
      group: rowStyles(FIRST_BLOCK_ROW + 3),
      header1: rowStyles(FIRST_BLOCK_ROW + 4),
      header2: rowStyles(FIRST_BLOCK_ROW + 5),
      data: rowStyles(FIRST_BLOCK_ROW + 6),
      signature1: cellStyle(FIRST_BLOCK_ROW + 24, 1),
      signature2: cellStyle(FIRST_BLOCK_ROW + 25, 1),
    };
  }

  applyStyle(cell, style) {
    if (!style) return;
    if (style.font) cell.font = clone(style.font);
    if (style.fill) cell.fill = clone(style.fill);
    if (style.border) cell.border = clone(style.border);
    if (style.alignment) cell.alignment = clone(style.alignment);
    if (style.numFmt) cell.numFmt = style.numFmt;
  }

  /**
   * ไฮไลท์พื้นหลังสีแดง/ตัวอักษรดำ เมื่อข้อความในช่องมีคำว่า "ชำรุด"
   * (ใช้เฉพาะคอลัมน์ 12 — หมายเหตุ/ผู้ใช้ครุภัณฑ์) ตามข้อกำหนดของผู้ใช้
   */
  highlightDamagedText(cell, value) {
    if (typeof value !== 'string' || !value.includes('ชำรุด')) return;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF0000' } };
    cell.font = { ...(cell.font || {}), color: { argb: 'FF000000' } };
  }

  applyRowStyles(worksheet, rowNumber, styles) {
    const row = worksheet.getRow(rowNumber);
    for (let column = 1; column <= COLUMN_COUNT; column += 1) {
      this.applyStyle(row.getCell(column), styles[column - 1]);
    }
    return row;
  }

  /**
   * จัดเส้นตารางให้เป็นมาตรฐานเดียวกันทั้งหมด (thin + ดำ) เพื่อให้ preview/print หนาเท่ากันทุกเส้น
   * - เส้นตั้ง: ใช้ border-right ของทุกคอลัมน์ + border-left เฉพาะคอลัมน์ 1
   *   (ตัด border-left ของคอลัมน์อื่นออก เพื่อไม่ให้มีเส้นซ้ำที่ขอบเดียวกัน)
   * - เส้นนอน: เส้นบนตารางที่แถวกลุ่มเลขช่อง, เส้นใต้หัวตาราง (header2), เส้นล่างตาราง (แถวข้อมูลสุดท้าย)
   */
  normalizeTableBorders(worksheet, { categoryRow, groupRow, header1Row, header2Row, dataStartRow, dataEndRow }) {
    const black = () => ({ style: 'thin', color: { argb: 'FF000000' } });

    // แถวประเภท (category) เคยมีเส้นล่างบางคอลัมน์จาก template → เอาออก กันเส้นซ้ำกับเส้นบนตาราง
    // (เล่มตัดโอนหน้าแรกไม่มีแถวนี้ → ข้าม)
    if (categoryRow) {
      for (let column = 1; column <= COLUMN_COUNT; column += 1) {
        const cell = worksheet.getCell(categoryRow, column);
        if (cell.border && typeof cell.border === 'object' && cell.border.bottom) {
          const next = { ...cell.border };
          delete next.bottom;
          cell.border = next;
        }
      }
    }

    const framedRows = [groupRow, header1Row, header2Row];
    for (let rowNumber = dataStartRow; rowNumber <= dataEndRow; rowNumber += 1) {
      framedRows.push(rowNumber);
    }

    framedRows.forEach((rowNumber) => {
      for (let column = 1; column <= COLUMN_COUNT; column += 1) {
        const cell = worksheet.getCell(rowNumber, column);
        const border = cell.border && typeof cell.border === 'object' ? { ...cell.border } : {};

        if (column === 1) border.left = black();
        else delete border.left;
        border.right = black();

        if (rowNumber === groupRow) border.top = black();
        else delete border.top;

        if (rowNumber === header2Row || rowNumber === dataEndRow) border.bottom = black();
        else delete border.bottom;

        cell.border = border;
      }
    });
  }

  /** เขียน 1 block (1 แผ่นที่) เริ่มที่ startRow — คืน { endRow, bodyPt } */
  buildPage(worksheet, startRow, page, styles, options = {}) {
    const { isTransfer = false, isFirstPageOfGroup = true, transferTo = null } = options;
    const assets = page.placements.map((placement) => placement.asset);
    const categories = [...new Set(assets.map((asset) => asset.category?.name).filter(Boolean))];
    const types = [...new Set(assets.map((asset) => asset.equipmentType?.name).filter(Boolean))];
    const agencies = [
      ...new Set(assets.map((asset) => (asset.location?.agency || asset.location?.name || '').trim()).filter(Boolean)),
    ];

    let row = startRow;
    const titleRow = row;
    this.applyRowStyles(worksheet, titleRow, styles.title);
    worksheet.getRow(titleRow).height = ROW_HEIGHTS.title;
    worksheet.getCell(titleRow, 1).value =
      isTransfer && isFirstPageOfGroup
        ? transferTo
          ? `${TRANSFER_TITLE_PREFIX} ${transferTo}`
          : TRANSFER_TITLE_FALLBACK
        : TITLE_TEXT;
    row += 1;

    this.applyRowStyles(worksheet, row, styles.page);
    worksheet.getRow(row).height = ROW_HEIGHTS.page;
    worksheet.getCell(row, 1).value = `แผ่นที่ ${page.page}`;
    worksheet.getCell(row, 10).value = AGENCY_TEXT;
    worksheet.getCell(row, COLUMN_COUNT + 1).value = ' ';
    row += 1;

    // เล่มตัดโอน: หน้าแรกของกลุ่มไม่มีบล็อก ประเภท (2) / ชื่อหรือชนิด (3) / หน่วยงาน (1)
    let categoryRow = null;
    if (!(isTransfer && isFirstPageOfGroup)) {
      this.applyRowStyles(worksheet, row, styles.category);
      worksheet.getRow(row).height = ROW_HEIGHTS.category;
      worksheet.getCell(row, 1).value = `ประเภท (2)      ${categories.join(', ')}`;
      worksheet.getCell(row, 4).value = `ชื่อหรือชนิดครุภัณฑ์ (3)  ${types.join(', ')}`;
      worksheet.getCell(row, 8).value = ` หน่วยงาน (1)    ${agencies.join(', ')}`;
      worksheet.getCell(row, COLUMN_COUNT + 1).value = ' ';
      categoryRow = row;
      row += 1;
    }

    this.applyRowStyles(worksheet, row, styles.group);
    worksheet.getRow(row).height = ROW_HEIGHTS.group;
    Object.entries(GROUP_NUMBERS).forEach(([column, text]) => {
      worksheet.getCell(row, Number(column)).value = text;
    });
    // เส้นบนตารางจะถูกจัดให้เป็นมาตรฐานเดียวกันใน normalizeTableBorders (หลังสร้างแถวข้อมูลครบ)
    const groupRow = row;
    row += 1;

    this.applyRowStyles(worksheet, row, styles.header1);
    worksheet.getRow(row).height = ROW_HEIGHTS.header1;
    TABLE_HEADER_LINE_1.forEach((text, index) => {
      worksheet.getCell(row, index + 1).value = text || null;
    });
    row += 1;

    this.applyRowStyles(worksheet, row, styles.header2);
    worksheet.getRow(row).height = ROW_HEIGHTS.header2;
    TABLE_HEADER_LINE_2.forEach((text, index) => {
      worksheet.getCell(row, index + 1).value = text || null;
    });
    row += 1;

    // แถวข้อมูล (ใช้สไตล์เดียวกับแถวข้อมูลปกติ)
    let bodyPt = 0;
    const firstDataRow = row;
    for (const placement of page.placements) {
      const lines = this.buildItemLines(placement);
      const lineCount = Math.max(...Object.values(lines).map((value) => value.length), 1);
      const rowHeight = lineCount * LINE_PT;
      bodyPt += rowHeight;

      for (let offset = 0; offset < lineCount; offset += 1) {
        const target = worksheet.getRow(row + offset);
        for (let column = 1; column <= COLUMN_COUNT; column += 1) {
          const cell = target.getCell(column);
          this.applyStyle(cell, styles.data[column - 1]);
          const value = lines[String(column)][offset];
          cell.value = value !== undefined && value !== null && value !== '' ? value : null;
          if (column === COLUMN_COUNT) this.highlightDamagedText(cell, cell.value);
        }
        target.getCell(COLUMN_COUNT + 1).value = ' ';
        target.height = LINE_PT;
      }
      row += lineCount;
    }
    if (bodyPt > PAGE_BODY_PT) {
      const error = new Error(
        `แผ่นที่ ${page.page} มีข้อความเกินพื้นที่พิมพ์ (${Math.round(bodyPt)}pt / ${PAGE_BODY_PT}pt) กรุณาย้ายรายการไปแผ่นอื่น`
      );
      error.statusCode = 422;
      error.pages = [page.page];
      throw error;
    }

    // เติมแถวว่างให้ตารางเต็ม 1 แผ่น A4 เสมอ (แม้ข้อมูลไม่เต็ม)
    const usedRows = row - firstDataRow;
    const blankRows = Math.max(0, DATA_ROWS_PER_PAGE - usedRows);
    for (let offset = 0; offset < blankRows; offset += 1) {
      const target = worksheet.getRow(row + offset);
      for (let column = 1; column <= COLUMN_COUNT; column += 1) {
        this.applyStyle(target.getCell(column), styles.data[column - 1]);
        target.getCell(column).value = null;
      }
      target.getCell(COLUMN_COUNT + 1).value = ' ';
      target.height = LINE_PT;
    }
    row += blankRows;

    // ปรับเส้นตารางทั้ง block ให้เป็น thin+ดำ และมีเส้นขอบละ 1 เส้น (กัน preview หนาไม่เท่ากัน)
    const tableBottomRow = row - 1;
    this.normalizeTableBorders(worksheet, {
      categoryRow,
      groupRow,
      header1Row: groupRow + 1,
      header2Row: groupRow + 2,
      dataStartRow: firstDataRow,
      dataEndRow: tableBottomRow >= firstDataRow ? tableBottomRow : firstDataRow - 1,
    });

    // แถวว่างคั่นระหว่างตารางกับแถวลงนาม (ไม่มีเส้นตาราง)
    worksheet.getRow(row).height = LINE_PT;
    row += SPACER_ROWS;

    // เล่มตัดโอน: แถว "ผู้ตรวจสอบ" 3 ช่อง ท้ายทุกแผ่น
    if (isTransfer) {
      const examinerRow = worksheet.getRow(row);
      const examinerCells = [1, 4, 8];
      for (const column of examinerCells) {
        this.applyStyle(examinerRow.getCell(column), styles.signature1);
        examinerRow.getCell(column).value = EXAMINER_TEXT;
      }
      worksheet.mergeCells(row, 1, row, 3);
      worksheet.mergeCells(row, 4, row, 7);
      worksheet.mergeCells(row, 8, row, PRINT_COLUMNS);
      examinerRow.height = ROW_HEIGHTS.signature;
      row += 1;
    }

    // แถวลงนามกรรมการ (เล่มตัดโอน: เฉพาะหน้าแรกของกลุ่ม)
    if (!isTransfer || isFirstPageOfGroup) {
      const signature1 = worksheet.getRow(row);
      this.applyStyle(signature1.getCell(1), styles.signature1);
      signature1.getCell(1).value = SIGNATURE_LINE_1;
      worksheet.mergeCells(row, 1, row, PRINT_COLUMNS);
      signature1.height = ROW_HEIGHTS.signature;
      row += 1;

      const signature2 = worksheet.getRow(row);
      this.applyStyle(signature2.getCell(1), styles.signature2);
      signature2.getCell(1).value = SIGNATURE_LINE_2;
      worksheet.mergeCells(row, 1, row, PRINT_COLUMNS);
      signature2.height = ROW_HEIGHTS.signature;
      row += 1;
    }

    return { endRow: row - 1, bodyPt };
  }

  /** สร้าง worksheet ของกลุ่ม (ชื่อ sheet ตามช่วงแผ่นที่จริง) */
  buildGroupWorksheet(workbook, group, styles, { coverRows = 0, isTransfer = false } = {}) {
    const firstPage = group.pages[0]?.page ?? group.pageStart;
    const lastPage = group.pages[group.pages.length - 1]?.page ?? group.pageEnd;
    const sheetName = `${firstPage}-${lastPage} ${group.label}`.slice(0, 31);

    const worksheet = workbook.addWorksheet(sheetName, {
      properties: { defaultRowHeight: LINE_PT },
      views: [{ state: 'normal', showGridLines: true, zoomScale: 90 }],
    });

    COLUMN_WIDTHS.forEach((width, index) => {
      worksheet.getColumn(index + 1).width = width;
    });
    for (let column = COLUMN_COUNT + 1; column <= PRINT_COLUMNS; column += 1) {
      worksheet.getColumn(column).width = 2;
    }

    const breaks = [];
    let row = coverRows > 0 ? coverRows + 1 : 1;
    if (coverRows > 0) {
      for (let coverRow = 1; coverRow <= coverRows; coverRow += 1) {
        worksheet.getRow(coverRow).height = COVER_ROW_HEIGHT;
      }
      // ปกเป็นหน้าของตัวเอง → บังคับตัดหน้าหลังปก
      breaks.push({ id: coverRows, max: 16383, man: 1 });
    }

    const pages = group.pages.length ? group.pages : [{ page: group.pageStart, placements: [] }];
    for (const [index, page] of pages.entries()) {
      const result = this.buildPage(worksheet, row, page, styles, {
        isTransfer,
        isFirstPageOfGroup: index === 0,
        transferTo: group.transferTo || null,
      });
      row = result.endRow + 1;
      breaks.push({ id: result.endRow, max: 16383, man: 1 });
    }

    worksheet.pageSetup.paperSize = 9;
    worksheet.pageSetup.orientation = 'landscape';
    // Fit to 1 หน้ากว้าง + ความสูงอัตโนมัติ: Excel ย่อเฉพาะความกว้าง
    // และยังเคารพ manual row break (1 block = 1 หน้า) — ต่างจาก FitToHeight > 0
    worksheet.pageSetup.fitToPage = true;
    worksheet.pageSetup.fitToWidth = 1;
    worksheet.pageSetup.fitToHeight = 0;
    worksheet.pageSetup.margins = {
      left: 0.2362204724409449,
      right: 0.15748031496062992,
      top: 0.4330708661417323,
      bottom: 0.2755905511811024,
      header: 0.31496062992125984,
      footer: 0.1968503937007874,
    };
    worksheet.pageSetup.printArea = `A1:Q${row - 1}`;
    worksheet.rowBreaks = breaks;
    worksheet.autoFilter = undefined;

    return worksheet;
  }

  /**
   * ใส่ drawing ปกจาก template กลับเข้า sheet เป้าหมาย (ExcelJS ไม่รองรับ text box)
   * @param {Buffer} buffer ไฟล์ที่ exceljs สร้าง
   * @param {{ part: number, covers: Array<{sheetIndex:number, drawingIndex:number}> }} options
   *        sheetIndex = ลำดับ worksheet (1 = sheet1.xml), drawingIndex = 1 (ส่วนที่ N) หรือ 2 (วิทยุ อส.)
   */
  async injectCoverDrawings(buffer, { part, covers = [] }) {
    const validCovers = covers.filter(
      (cover) => Number(cover.sheetIndex) > 0 && [1, 2].includes(Number(cover.drawingIndex))
    );
    if (validCovers.length === 0) return buffer;

    const templateBuffer = await fs.promises.readFile(TEMPLATE_FILE);
    const templateZip = await JSZip.loadAsync(templateBuffer);
    const outputZip = await JSZip.loadAsync(buffer);
    const usedDrawings = new Set();
    const drawingXmlByIndex = new Map();

    for (const cover of validCovers) {
      const drawingIndex = Number(cover.drawingIndex);
      const sheetIndex = Number(cover.sheetIndex);
      const drawingFile = templateZip.file(`xl/drawings/drawing${drawingIndex}.xml`);
      if (!drawingFile) continue;

      let drawingXml = await drawingFile.async('string');
      if (Number(part) === 1) {
        // drawing1 ของ template เขียน "(ส่วนที่ 2)" → เปลี่ยนตามส่วนที่ส่งออก
        drawingXml = drawingXml
          .replace('<a:t> (ส่วนที่ 2)</a:t>', '<a:t> (ส่วนที่ 1)</a:t>')
          .replace('<a:t> 2)</a:t>', '<a:t> 1)</a:t>');
      }
      usedDrawings.add(drawingIndex);
      drawingXmlByIndex.set(drawingIndex, drawingXml);

      const sheetPath = `xl/worksheets/sheet${sheetIndex}.xml`;
      const sheetFile = outputZip.file(sheetPath);
      if (!sheetFile) continue;

      let sheetXml = await sheetFile.async('string');
      if (!/<drawing\b/.test(sheetXml)) {
        if (!/xmlns:r=/.test(sheetXml)) {
          sheetXml = sheetXml.replace(
            /<worksheet\b/,
            '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
          );
        }
        sheetXml = sheetXml.replace('</worksheet>', '<drawing r:id="rIdCoverDrawing"/></worksheet>');
        outputZip.file(sheetPath, sheetXml);
      }

      const relsPath = `xl/worksheets/_rels/sheet${sheetIndex}.xml.rels`;
      const target = `../drawings/drawing${drawingIndex}.xml`;
      const relationship =
        `<Relationship Id="rIdCoverDrawing" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="${target}"/>`;
      let relsXml;
      if (outputZip.file(relsPath)) {
        relsXml = await outputZip.file(relsPath).async('string');
        if (!relsXml.includes(target)) {
          relsXml = relsXml.replace('</Relationships>', `${relationship}</Relationships>`);
        }
      } else {
        relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationship}</Relationships>`;
      }
      outputZip.file(relsPath, relsXml);
    }

    if (usedDrawings.size === 0) return buffer;

    for (const drawingIndex of usedDrawings) {
      outputZip.file(`xl/drawings/drawing${drawingIndex}.xml`, drawingXmlByIndex.get(drawingIndex));
    }

    // อัปเดต Content Types ให้ครอบคลุม drawing ที่ใช้ (drawing1/drawing2)
    const contentTypesPath = '[Content_Types].xml';
    let contentTypesXml = await outputZip.file(contentTypesPath).async('string');
    for (const drawingIndex of usedDrawings) {
      const partName = `/xl/drawings/drawing${drawingIndex}.xml`;
      if (!contentTypesXml.includes(partName)) {
        contentTypesXml = contentTypesXml.replace(
          '</Types>',
          `<Override PartName="${partName}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`
        );
      }
    }
    outputZip.file(contentTypesPath, contentTypesXml);

    // คงฟอนต์ Normal (font 0) ให้ตรงกับ template (CordiaUPC 14)
    // สำคัญมาก: Excel ใช้ฟอนต์ Normal เป็นตัวกำหนดความกว้างคอลัมน์ (max digit width)
    // ถ้าเปลี่ยนเป็นฟอนต์อื่น คอลัมน์จะกว้างขึ้นจนพิมพ์ไม่พอดี 1 หน้ากว้าง
    const stylesPath = 'xl/styles.xml';
    const templateStylesFile = templateZip.file(stylesPath);
    if (outputZip.file(stylesPath) && templateStylesFile) {
      const templateStylesXml = await templateStylesFile.async('string');
      const templateNormalFont = (templateStylesXml.match(/<font\b[\s\S]*?<\/font>/) || [])[0];
      if (templateNormalFont) {
        const stylesXml = await outputZip.file(stylesPath).async('string');
        const patched = stylesXml.replace(/<font\b[\s\S]*?<\/font>/, templateNormalFont);
        outputZip.file(stylesPath, patched);
      }
    }

    return outputZip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }

  /**
   * สร้างไฟล์ Excel ของเล่ม
   * @param {{ part: number|string, fiscalYear?: number|string }} params
   * @returns {Promise<{buffer: Buffer, filename: string, stats: object}>}
   */
  async generateBookExcel({ part, fiscalYear }) {
    const partNumber = [1, 2, TRANSFER_PART].includes(Number(part)) ? Number(part) : 1;
    const isTransfer = partNumber === TRANSFER_PART;
    if (!fs.existsSync(TEMPLATE_FILE)) {
      const error = new Error('ไม่พบไฟล์ต้นแบบรายงาน (backend/templates/asset-register-template.xlsx)');
      error.statusCode = 500;
      throw error;
    }

    const book = await this.getBook({ part: partNumber, fiscalYear });

    let workbook;
    try {
      workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(TEMPLATE_FILE);
    } catch (error) {
      const templateError = new Error('ไม่สามารถอ่านไฟล์ต้นแบบรายงานได้ กรุณาตรวจสอบไฟล์ต้นแบบ');
      templateError.statusCode = 500;
      throw templateError;
    }

    const sourceSheet = workbook.worksheets[0];
    const styles = this.captureTemplateStyles(sourceSheet);

    [...workbook.worksheets].forEach((sheet) => workbook.removeWorksheet(sheet.id));
    workbook.definedNames.matrixMap = {};
    workbook.views = [{ activeTab: 0 }];

    let totalPages = 0;
    const covers = [];
    book.groups.forEach((group, index) => {
      // ปกหลัก = กลุ่มแรก; ปกย่อย "วิทยุ อส." = กลุ่มที่ชื่อมี วิทยุ อส. (ตามต้นฉบับ 04 sheet2)
      // เล่มตัดโอนไม่มีปก text box (ต้นฉบับชีต "ตัดโอน" ไม่มีรูปวาด)
      const isRadioCover = partNumber === 2 && /วิทยุ\s*อส\./.test(group.label || '');
      const hasCover = !isTransfer && (index === 0 || isRadioCover || Boolean(group.coverTitle));
      const coverRows = hasCover ? (isRadioCover ? RADIO_COVER_ROWS : COVER_ROWS) : 0;

      this.buildGroupWorksheet(workbook, group, styles, { coverRows, isTransfer });
      if (hasCover) {
        covers.push({
          sheetIndex: index + 1,
          drawingIndex: isRadioCover ? 2 : 1,
        });
      }
      totalPages += group.pages.length;
    });

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const withCover = await this.injectCoverDrawings(buffer, { part: partNumber, covers });

    const fileYear = book.fiscalYear || fiscalYear || '';
    const transferRecipients = [
      ...new Set(book.groups.map((group) => (group.transferTo || '').trim()).filter(Boolean)),
    ];
    const transferName =
      transferRecipients.length === 1
        ? `05 ${fileYear} สบพ. ตัดโอนให้ ${transferRecipients[0]}.xlsx`
        : `05 ${fileYear} สบพ. ตัดโอน.xlsx`;
    return {
      buffer: withCover,
      filename: isTransfer
        ? transferName
        : `${partNumber === 1 ? '03' : '04'} ${fileYear} สบร. (บำรุงรักษา) ส่วนที่ ${partNumber}.xlsx`,
      stats: {
        part: partNumber,
        fiscalYear: book.fiscalYear,
        groups: book.groups.length,
        pages: totalPages,
        placements: book.groups.reduce(
          (sum, group) => sum + group.pages.reduce((inner, page) => inner + page.placements.length, 0),
          0
        ),
      },
    };
  }
}

module.exports = new RegisterReportService();
module.exports.wrapText = wrapText;
/** จำนวนแถวที่ placement หนึ่งกินในตาราง (ใช้ตรวจพื้นที่ 22 แถว/แผ่น) */
module.exports.countPlacementLines = (placement) => {
  const lines = module.exports.buildItemLines(placement);
  return Math.max(...Object.values(lines).map((value) => value.length), 1);
};
