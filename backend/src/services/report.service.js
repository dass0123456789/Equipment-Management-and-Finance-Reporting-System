const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const prisma = require('../utils/prisma');
const { resolveFiscalYear } = require('../utils/fiscalYear');
const { isPlaceholderAssetNumber } = require('../utils/assetNumber');

/**
 * ค่าคงที่ของแบบฟอร์ม "แบบทะเบียนครุภัณฑ์" กรมประชาสัมพันธ์
 * อ้างอิงไฟล์ต้นแบบ backend/templates/asset-register-template.xlsx
 */
const TEMPLATE_FILE = path.join(__dirname, '..', '..', 'templates', 'asset-register-template.xlsx');
const SHEET_NAME = 'แบบทะเบียนครุภัณฑ์';
const ROWS_PER_PAGE = 17;
const FIRST_BLOCK_ROW = 29;
const BLOCK_HEIGHT = 26; // title .. signature (row 2)
const COLUMN_COUNT = 12;
// แถวลงนาม merge ถึงคอลัมน์ Q (A:Q) เพราะข้อความยาวเกินความกว้าง A:L ของต้นแบบ
const SIGNATURE_SPAN = 17;

const TITLE_TEXT = 'แบบทะเบียนครุภัณฑ์';
const AGENCY_TEXT = 'ส่วนราชการ        กรมประชาสัมพันธ์';

// แถวหัวตาราง 2 บรรทัดตามต้นแบบ (ไม่มีคอลัมน์ "ลำดับที่")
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
  '',
];

// กลุ่มเลขช่องตามแบบฟอร์มราชการ
const GROUP_NUMBERS = {
  2: '(4)',
  4: '(5)',
  6: '(6)',
  7: '(7)',
  9: '(8)',
  10: '(9)',
  11: '(10)',
};

// ช่องลงนามคณะกรรมการ (ข้อความคงที่จากต้นแบบ)
const SIGNATURE_LINE_1 =
  '    (ลงชื่อ) ……..……………….....……….. ประธานกรรมการ   (ลงชื่อ).........................................กรรมการ   (ลงชื่อ)........................................กรรมการ   ';
const SIGNATURE_LINE_2 =
  '    (ลงชื่อ) ……..….....……………………..กรรมการและเลขานุการ   (ลงชื่อ).........................................กรรมการและผู้ช่วยเลขานุการ  ';

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

const clone = (value) => (value === undefined || value === null ? value : JSON.parse(JSON.stringify(value)));

class ReportService {
  /**
   * แปลงวันที่เป็นข้อความไทยแบบ "d ดดด bb" (ปี พ.ศ. 2 หลัก) ตามต้นแบบ
   */
  formatThaiDateShort(date) {
    if (!date) return '';
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    const day = d.getDate();
    const month = THAI_MONTHS_SHORT[d.getMonth()];
    const thaiYearShort = String(d.getFullYear() + 543).slice(-2);
    return `${day} ${month} ${thaiYearShort}`;
  }

  /**
   * แปลงราคาเป็นข้อความตามต้นแบบ: จำนวนเต็มลงท้าย ".-" / มีสตางค์แสดง 2 ตำแหน่ง
   */
  formatPriceLiteral(price) {
    if (price === undefined || price === null || price === '') return '';
    const value = Number(price);
    if (!Number.isFinite(value)) return '';
    const hasSatang = Math.round(value * 100) % 100 !== 0;
    if (hasSatang) {
      return value.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return `${value.toLocaleString('en-US')}.-`;
  }

  /**
   * สร้างเงื่อนไข Prisma จากตัวกรองรายงาน (ใช้ร่วมกันระหว่าง preview และ export)
   * @param {object} filters { fiscalYear|year, categoryId, locationId, equipmentTypeId, status }
   * @returns {{where: object, fiscalYear: number|null}}
   */
  buildWhere(filters = {}) {
    const where = {};
    const fiscalYear = resolveFiscalYear(filters.fiscalYear ?? filters.year);

    if (fiscalYear) {
      // ปีงบประมาณแบบสะสม: ครุภัณฑ์ทั้งหมดที่ "ได้มาแล้ว ณ สิ้นปีงบนั้น"
      // (ทะเบียนปีงบไหนก็รวมครุภัณฑ์เก่าที่ได้มาก่อนหน้าไว้ด้วย — ตรงตามแบบ สบร.)
      const gregorianYear = fiscalYear - 543;
      where.acquisitionDate = {
        lte: new Date(Date.UTC(gregorianYear, 8, 30, 23, 59, 59, 999)),
      };
    }

    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    if (filters.locationId) {
      where.locationId = filters.locationId;
    }

    if (filters.equipmentTypeId) {
      where.equipmentTypeId = filters.equipmentTypeId;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    // กรองตาม "ส่วนของเล่ม" (part 3 = เฉพาะรายการที่ถูกจัดเข้าเล่มตัดโอน)
    if (filters.part !== undefined && filters.part !== null && filters.part !== '') {
      const partNumber = Number(filters.part);
      if ([1, 2, 3].includes(partNumber)) {
        where.placements = { some: { group: { part: partNumber } } };
      }
    }

    return { where, fiscalYear };
  }

  /**
   * ดึงรายการครุภัณฑ์ตามเงื่อนไขรายงาน (เรียงตามวันที่ได้มา แล้วเลขครุภัณฑ์)
   */
  async findAssets(filters = {}) {
    const { where } = this.buildWhere(filters);

    return prisma.asset.findMany({
      where,
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
      orderBy: [{ acquisitionDate: 'asc' }, { assetNumber: 'asc' }],
    });
  }

  /**
   * ข้อมูลสำหรับตาราง preview ในหน้าออกรายงาน (12 คอลัมน์เดียวกับไฟล์ Excel)
   */
  async getPreviewAssets(filters = {}) {
    const assets = await this.findAssets(filters);
    // รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ (เลขตัวแทน BOOK-…) → หน้า preview เว้นช่องว่างเหมือนเอกสาร
    return assets.map((asset) => ({
      ...asset,
      isPlaceholder: isPlaceholderAssetNumber(asset.assetNumber),
    }));
  }

  /**
   * รายการปีงบประมาณ (พ.ศ.) สำหรับตัวเลือกในหน้ารายงาน เรียงจากมากไปน้อย
   * ปีงบฯ เป็นแบบสะสม — ปีใดก็ตามที่มีครุภัณฑ์ "ได้มาแล้ว" จึงมีข้อมูลตั้งแต่ปีที่ได้มาครั้งแรก
   * ถึงปีงบปัจจุบัน
   */
  async getAvailableFiscalYears() {
    const earliest = await prisma.asset.findFirst({
      where: { acquisitionDate: { not: null } },
      orderBy: { acquisitionDate: 'asc' },
      select: { acquisitionDate: true },
    });
    if (!earliest) return [];

    const currentFy = (() => {
      const now = new Date();
      const fiscalAD = now.getUTCMonth() >= 9 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
      return fiscalAD + 543;
    })();

    const d = new Date(earliest.acquisitionDate);
    const earliestFy = (d.getUTCMonth() >= 9 ? d.getUTCFullYear() + 1 : d.getUTCFullYear()) + 543;

    const years = [];
    for (let y = currentFy; y >= earliestFy; y -= 1) years.push(y);
    return years;
  }

  /**
   * เก็บสไตล์ของเซลล์ในบล็อกต้นแบบ (หน้าแรกของ template) ไว้ใช้สร้างทุกหน้า
   */
  captureTemplateStyles(worksheet) {
    const cellStyle = (rowNumber, columnNumber) => {
      const cell = worksheet.getCell(rowNumber, columnNumber);
      return {
        font: clone(cell.font),
        fill: clone(cell.fill),
        border: clone(cell.border),
        alignment: clone(cell.alignment),
        numFmt: cell.numFmt,
      };
    };

    const rowStyles = (rowNumber) =>
      Array.from({ length: COLUMN_COUNT }, (_, index) => cellStyle(rowNumber, index + 1));

    return {
      title: rowStyles(29),
      page: rowStyles(30),
      category: rowStyles(31),
      group: rowStyles(32),
      header1: rowStyles(33),
      header2: rowStyles(34),
      data: rowStyles(35),
      signature1: cellStyle(53, 1),
      signature2: cellStyle(54, 1),
    };
  }

  /**
   * ใช้สไตล์กับเซลล์ (clone ก่อนทุกครั้งเพื่อไม่ให้ object ถูกใช้ร่วมกัน)
   */
  applyStyle(cell, style) {
    if (!style) return;
    if (style.font) cell.font = clone(style.font);
    if (style.fill) cell.fill = clone(style.fill);
    if (style.border) cell.border = clone(style.border);
    if (style.alignment) cell.alignment = clone(style.alignment);
    if (style.numFmt) cell.numFmt = style.numFmt;
  }

  applyRowStyles(worksheet, rowNumber, styles) {
    const row = worksheet.getRow(rowNumber);
    for (let column = 1; column <= COLUMN_COUNT; column += 1) {
      this.applyStyle(row.getCell(column), styles[column - 1]);
    }
    return row;
  }

  addBottomBorder(style) {
    const border = clone(style.border) || {};
    border.bottom = { style: 'thin', color: { indexed: 64 } };
    return { ...style, border };
  }

  /**
   * เขียนข้อมูลลงแถวข้อมูลของหน้า
   */
  writeDataRow(worksheet, rowNumber, asset, dataStyles) {
    const row = worksheet.getRow(rowNumber);
    for (let column = 1; column <= COLUMN_COUNT; column += 1) {
      this.applyStyle(row.getCell(column), dataStyles[column - 1]);
    }

    if (!asset) {
      row.height = 23.25;
      return;
    }

    const dash = (value) => {
      if (value === undefined || value === null) return '-';
      const text = String(value).trim();
      return text === '' ? '-' : text;
    };

    const custodian = asset.custodian ? String(asset.custodian).trim() : '';
    const remarks = asset.remarks ? String(asset.remarks).trim() : '';
    const remarkParts = [];
    if (remarks) remarkParts.push(remarks);
    if (custodian) remarkParts.push(`(ผู้ใช้: ${custodian})`);

    const values = [
      dash(this.formatThaiDateShort(asset.acquisitionDate)),
      isPlaceholderAssetNumber(asset.assetNumber) ? '' : dash(asset.assetNumber),
      dash(asset.name),
      dash(asset.serialNumber),
      dash(this.formatPriceLiteral(asset.price)),
      dash(asset.acquisitionMethod),
      dash(asset.documentRef),
      dash(asset.location?.name),
      dash(asset.disbursementProof),
      dash(asset.changeDetails),
      dash(asset.changeDocumentRef),
      remarkParts.length > 0 ? remarkParts.join(' ') : '-',
    ];

    values.forEach((value, index) => {
      row.getCell(index + 1).value = value;
    });

    // คอลัมน์ L เป็นคอลัมน์สุดท้าย ข้อความยาวจะล้นทะลุเส้นตารางออกนอกตาราง
    // วางช่องว่างในคอลัมน์ M (นอก print area) เพื่อให้ Excel ตัดข้อความที่ขอบช่อง L
    row.getCell(COLUMN_COUNT + 1).value = ' ';

    row.height = 23.25;
  }

  /**
   * สร้างหนึ่งหน้าของแบบฟอร์ม (header + 17 แถวข้อมูล + ช่องลงนาม)
   */
  buildPage(worksheet, pageIndex, pageAssets, styles, meta) {
    const startRow = FIRST_BLOCK_ROW + pageIndex * BLOCK_HEIGHT;

    const titleRow = startRow;
    const numberRow = startRow + 1;
    const categoryRow = startRow + 2;
    const groupRow = startRow + 3;
    const headerRow1 = startRow + 4;
    const headerRow2 = startRow + 5;
    const firstDataRow = startRow + 6;
    const spacerRow = startRow + BLOCK_HEIGHT - 3;
    const signatureRow1 = startRow + BLOCK_HEIGHT - 2;
    const signatureRow2 = startRow + BLOCK_HEIGHT - 1;

    // ชื่อแบบฟอร์ม
    this.applyRowStyles(worksheet, titleRow, styles.title);
    worksheet.getRow(titleRow).height = 23.25;
    worksheet.getCell(titleRow, 1).value = TITLE_TEXT;

    // แผ่นที่ และส่วนราชการ
    this.applyRowStyles(worksheet, numberRow, styles.page);
    worksheet.getRow(numberRow).height = 23.25;
    worksheet.getCell(numberRow, 1).value = `แผ่นที่ ${pageIndex + 1}`;
    worksheet.getCell(numberRow, 10).value = AGENCY_TEXT;
    // ช่องว่างคอลัมน์ M กันข้อความหัวรายงานล้นเกินขอบขวาตาราง (คอลัมน์ L)
    worksheet.getCell(numberRow, COLUMN_COUNT + 1).value = ' ';

    // ประเภท (2), ชื่อหรือชนิดครุภัณฑ์ (3), หน่วยงาน (1)
    const equipmentTypes = [];
    pageAssets.forEach((asset) => {
      const name = asset.equipmentType?.name;
      if (name && !equipmentTypes.includes(name)) equipmentTypes.push(name);
    });

    this.applyRowStyles(worksheet, categoryRow, styles.category);
    worksheet.getRow(categoryRow).height = 20.25;
    worksheet.getCell(categoryRow, 1).value = `ประเภท (2)      ${meta.categoryName} `;
    worksheet.getCell(categoryRow, 4).value = `ชื่อหรือชนิดครุภัณฑ์ (3)  ${equipmentTypes.join(',')}`;
    worksheet.getCell(categoryRow, 8).value = ` หน่วยงาน (1)    ${meta.agencyName}`;
    worksheet.getCell(categoryRow, COLUMN_COUNT + 1).value = ' ';

    // แถวกลุ่มเลขช่อง (4)..(10)
    this.applyRowStyles(worksheet, groupRow, styles.group);
    worksheet.getRow(groupRow).height = 23.25;
    Object.entries(GROUP_NUMBERS).forEach(([column, text]) => {
      worksheet.getCell(groupRow, Number(column)).value = text;
    });

    // หัวตาราง 2 บรรทัด
    this.applyRowStyles(worksheet, headerRow1, styles.header1);
    this.applyRowStyles(worksheet, headerRow2, styles.header2);
    worksheet.getRow(headerRow1).height = 23.25;
    worksheet.getRow(headerRow2).height = 23.25;
    TABLE_HEADER_LINE_1.forEach((text, index) => {
      worksheet.getCell(headerRow1, index + 1).value = text || null;
    });
    TABLE_HEADER_LINE_2.forEach((text, index) => {
      worksheet.getCell(headerRow2, index + 1).value = text || null;
    });

    // 17 แถวข้อมูล (แถวสุดท้ายเพิ่มเส้นล่างปิดตาราง)
    const lastDataRow = firstDataRow + ROWS_PER_PAGE - 1;
    for (let index = 0; index < ROWS_PER_PAGE; index += 1) {
      const rowNumber = firstDataRow + index;
      const isLast = rowNumber === lastDataRow;
      const dataStyles = isLast ? styles.data.map((style) => this.addBottomBorder(style)) : styles.data;
      this.writeDataRow(worksheet, rowNumber, pageAssets[index] || null, dataStyles);
    }

    // แถวว่างก่อนช่องลงนาม
    worksheet.getRow(spacerRow).height = 23.25;

    // ช่องลงนาม (รวมเซลล์ A:L ทั้งแถว)
    const signature1Cell = worksheet.getCell(signatureRow1, 1);
    this.applyStyle(signature1Cell, styles.signature1);
    signature1Cell.value = SIGNATURE_LINE_1;
    // ขยาย merge ถึงคอลัมน์ O เพราะข้อความบรรทัดที่ 1 ยาวเกินความกว้าง A:L ของต้นแบบ
    // (ต้นแบบเองถูกตัดคำว่า "กรรมการ" ตัวสุดท้ายหาย) — ช่วง M:O จะถูกเพิ่มใน print area
    worksheet.mergeCells(signatureRow1, 1, signatureRow1, SIGNATURE_SPAN);
    worksheet.getRow(signatureRow1).height = 24;

    const signature2Cell = worksheet.getCell(signatureRow2, 1);
    this.applyStyle(signature2Cell, styles.signature2);
    signature2Cell.value = SIGNATURE_LINE_2;
    worksheet.mergeCells(signatureRow2, 1, signatureRow2, SIGNATURE_SPAN);
    worksheet.getRow(signatureRow2).height = 24;

    return signatureRow2;
  }

  /**
   * ใส่ drawing1.xml (กรอบข้อความปก) กลับเข้าไฟล์ .xlsx ที่ exceljs สร้าง
   * เนื่องจาก exceljs ไม่รองรับ drawing/text box
   */
  async injectCoverDrawing(buffer) {
    const templateBuffer = await fs.promises.readFile(TEMPLATE_FILE);
    const templateZip = await JSZip.loadAsync(templateBuffer);
    const drawingFile = templateZip.file('xl/drawings/drawing1.xml');
    if (!drawingFile) {
      return buffer;
    }
    const drawingXml = await drawingFile.async('string');

    const outputZip = await JSZip.loadAsync(buffer);
    outputZip.file('xl/drawings/drawing1.xml', drawingXml);

    const sheetPath = 'xl/worksheets/sheet1.xml';
    let sheetXml = await outputZip.file(sheetPath).async('string');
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

    const relsPath = 'xl/worksheets/_rels/sheet1.xml.rels';
    const relationship =
      '<Relationship Id="rIdCoverDrawing" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>';
    let relsXml;
    if (outputZip.file(relsPath)) {
      relsXml = await outputZip.file(relsPath).async('string');
      if (!relsXml.includes('../drawings/drawing1.xml')) {
        relsXml = relsXml.replace('</Relationships>', `${relationship}</Relationships>`);
      }
    } else {
      relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationship}</Relationships>`;
    }
    outputZip.file(relsPath, relsXml);

    const contentTypesPath = '[Content_Types].xml';
    let contentTypesXml = await outputZip.file(contentTypesPath).async('string');
    if (!contentTypesXml.includes('/xl/drawings/drawing1.xml')) {
      contentTypesXml = contentTypesXml.replace(
        '</Types>',
        '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>'
      );
      outputZip.file(contentTypesPath, contentTypesXml);
    }

    // แก้ฟอนต์ Normal (fontId 0) ให้เป็น CordiaUPC 14 เหมือนต้นแบบ
    // exceljs เขียน styles.xml ใหม่ด้วย Calibri ทำให้ความกว้างคอลัมน์แบบ pt ใหญ่ขึ้น ~10%
    // และคอลัมน์ L ถูกตัดขอบขวาเมื่อพิมพ์ A4
    const stylesPath = 'xl/styles.xml';
    const stylesXml = await outputZip.file(stylesPath).async('string');
    const patchedStylesXml = stylesXml.replace(
      /<font>(?:(?!<\/font>).)*?<\/font>/,
      '<font><sz val="14"/><name val="CordiaUPC"/><family val="2"/></font>'
    );
    outputZip.file(stylesPath, patchedStylesXml);

    return outputZip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }

  /**
   * สร้างไฟล์ Excel ตามแบบทะเบียนครุภัณฑ์จากไฟล์ต้นแบบ
   * @param {object} filters { fiscalYear|year, categoryId, locationId, equipmentTypeId, status }
   * @returns {Promise<{buffer: Buffer, filename: string}>}
   */
  async generateAssetRegisterExcel(filters = {}) {
    if (!fs.existsSync(TEMPLATE_FILE)) {
      const error = new Error(
        'ไม่พบไฟล์ต้นแบบรายงาน (backend/templates/asset-register-template.xlsx) กรุณาติดตั้งไฟล์ต้นแบบก่อนส่งออก'
      );
      error.statusCode = 500;
      throw error;
    }

    const { categoryId, locationId } = filters;

    let assets;
    let category;
    let location;
    try {
      [assets, category, location] = await Promise.all([
        this.findAssets(filters),
        categoryId ? prisma.category.findUnique({ where: { id: categoryId } }) : null,
        locationId ? prisma.location.findUnique({ where: { id: locationId } }) : null,
      ]);
    } catch (error) {
      error.statusCode = error.statusCode || 500;
      throw error;
    }

    const { fiscalYear } = this.buildWhere(filters);

    let workbook;
    try {
      workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(TEMPLATE_FILE);
    } catch (error) {
      const templateError = new Error(
        'ไม่สามารถอ่านไฟล์ต้นแบบรายงาน (backend/templates/asset-register-template.xlsx) ได้ กรุณาตรวจสอบไฟล์ต้นแบบ'
      );
      templateError.statusCode = 500;
      throw templateError;
    }

    const sourceSheet = workbook.worksheets[0];
    const styles = this.captureTemplateStyles(sourceSheet);
    const templateLayout = {
      defaultRowHeight: sourceSheet.properties.defaultRowHeight || 23.25,
      columnWidths: sourceSheet.columns
        .slice(0, COLUMN_COUNT)
        .map((column) => column.width),
      margins: clone(sourceSheet.pageSetup.margins) || {},
    };

    // สร้าง worksheet ใหม่จากสไตล์ต้นแบบ แล้วตัด sheet เดิมทั้งหมดออก
    // (template มี sheet ซ้ำ/ซ่อน 23-31 และ Sheet4 ที่ไม่ต้องใช้)
    [...workbook.worksheets].forEach((sheet) => {
      workbook.removeWorksheet(sheet.id);
    });

    // ล้าง defined name ของ sheet เดิม (เช่น _FilterDatabase) ที่ชี้ไปยัง sheet ที่ถูกลบ
    workbook.definedNames.matrixMap = {};
    workbook.views = [{ activeTab: 0 }];

    const worksheet = workbook.addWorksheet(SHEET_NAME, {
      properties: { defaultRowHeight: templateLayout.defaultRowHeight },
      views: [{ state: 'normal', showGridLines: true, zoomScale: 100 }],
    });

    templateLayout.columnWidths.forEach((width, index) => {
      if (width) worksheet.getColumn(index + 1).width = width;
    });

    const categoryName = category?.name || '';
    const agencyName = (location?.agency || location?.name || '').trim();
    const meta = { categoryName, agencyName };

    const pages = [];
    for (let index = 0; index < assets.length; index += ROWS_PER_PAGE) {
      pages.push(assets.slice(index, index + ROWS_PER_PAGE));
    }
    if (pages.length === 0) {
      pages.push([]);
    }

    let lastRow = FIRST_BLOCK_ROW;
    pages.forEach((pageAssets, pageIndex) => {
      lastRow = this.buildPage(worksheet, pageIndex, pageAssets, styles, meta);
    });

    // แถวว่างใต้กรอบข้อความปก: ลดความสูงลงเล็กน้อยเพื่อให้ปกพิมพ์ได้พอดี 1 หน้า A4
    // (ไม่กระทบตำแหน่ง/ขนาดกรอบข้อความซึ่งผูกกับแถวที่ 5-23)
    for (let rowNumber = 24; rowNumber < FIRST_BLOCK_ROW; rowNumber += 1) {
      worksheet.getRow(rowNumber).height = 12;
    }

    // ตั้งค่าการพิมพ์: A4 แนวนอน, fit-to-1-page-wide เหมือนต้นแบบ
    // (ต้นแบบตั้ง FitToPagesWide=1 ทำให้ย่อให้พอดีความกว้างกระดาษเสมอ
    //  เมื่อเปลี่ยนกระดาษเป็น A4 คอลัมน์จะไม่ถูกตัดขอบขวา)
    worksheet.pageSetup.paperSize = 9; // A4
    worksheet.pageSetup.orientation = 'landscape';
    worksheet.pageSetup.fitToPage = true;
    worksheet.pageSetup.fitToWidth = 1;
    // fitToHeight = 0 → ย่อตามความกว้างเท่านั้น และ Excel ยังเคารพ manual row break
    // (ถ้า fitToHeight > 0 Excel จะคำนวณหน้าใหม่ทั้งเอกสารและเมิน manual break)
    worksheet.pageSetup.fitToHeight = 0;
    worksheet.pageSetup.margins = templateLayout.margins;
    // print area ขยายถึงคอลัมน์ Q ตาม merge แถวลงนาม (A:Q)
    worksheet.pageSetup.printArea = `A1:Q${lastRow}`;

    // เปิดหน้าใหม่หลังกรอบข้อความปก และหลังทุกหน้าของแบบฟอร์ม
    // (รวม block สุดท้ายด้วย — ถ้าไม่มี break ปิดท้าย Excel จะเสียบ automatic break
    //  กลาง block เมื่อ block สูงเกินหน้า A4 ทำให้แถวลงนามถูกตัดหาย)
    const rowBreaks = [{ id: FIRST_BLOCK_ROW - 1, max: 16383, man: 1 }];
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      rowBreaks.push({
        id: FIRST_BLOCK_ROW + pageIndex * BLOCK_HEIGHT + BLOCK_HEIGHT - 1,
        max: 16383,
        man: 1,
      });
    }
    worksheet.rowBreaks = rowBreaks;

    // ไม่ใส่ autofilter ตามแบบฟอร์มราชการ
    worksheet.autoFilter = undefined;

    worksheet.headerFooter.oddFooter = '';
    worksheet.headerFooter.evenFooter = '';
    worksheet.headerFooter.firstFooter = '';

    const xlsxBuffer = await workbook.xlsx.writeBuffer();
    const buffer = await this.injectCoverDrawing(Buffer.from(xlsxBuffer));

    const fileYear = fiscalYear || '';
    return {
      buffer,
      filename: `04 ${fileYear} สบร. (บำรุงรักษา) ส่วนที่ 2.xlsx`,
    };
  }
}

module.exports = new ReportService();
