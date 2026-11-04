const ExcelJS = require('exceljs');
const prisma = require('../utils/prisma');

class ReportService {
  /**
   * Helper to format a Date into Thai Buddhist Era date string (e.g. "15 ม.ค. 2567")
   */
  formatThaiDate(date) {
    if (!date) return '-';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    const day = String(d.getDate()).padStart(2, '0');
    const thaiMonths = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
    ];
    const month = thaiMonths[d.getMonth()];
    const thaiYear = d.getFullYear() + 543;
    return `${day} ${month} ${thaiYear}`;
  }

  /**
   * Build official government asset register Excel workbook
   * @param {object} filters { year, categoryId, locationId }
   * @returns {Promise<ExcelJS.Workbook>}
   */
  async generateAssetRegisterExcel(filters = {}) {
    const { year, categoryId, locationId } = filters;

    const where = {};

    let filterYearGregorian = null;
    let filterYearThai = null;

    if (year) {
      const parsedYear = parseInt(year, 10);
      if (!isNaN(parsedYear)) {
        if (parsedYear > 2400) {
          filterYearThai = parsedYear;
          filterYearGregorian = parsedYear - 543;
        } else {
          filterYearGregorian = parsedYear;
          filterYearThai = parsedYear + 543;
        }

        const startOfYear = new Date(`${filterYearGregorian}-01-01T00:00:00.000Z`);
        const endOfYear = new Date(`${filterYearGregorian}-12-31T23:59:59.999Z`);

        where.acquisitionDate = {
          gte: startOfYear,
          lte: endOfYear,
        };
      }
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (locationId) {
      where.locationId = locationId;
    }

    // Fetch assets and metadata in parallel
    const [assets, category, location] = await Promise.all([
      prisma.asset.findMany({
        where,
        include: {
          category: true,
          equipmentType: true,
          location: true,
        },
        orderBy: [{ acquisitionDate: 'asc' }, { assetNumber: 'asc' }],
      }),
      categoryId ? prisma.category.findUnique({ where: { id: categoryId } }) : null,
      locationId ? prisma.location.findUnique({ where: { id: locationId } }) : null,
    ]);

    // Create Excel Workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'EMFRS - Equipment Management System';
    workbook.lastModifiedBy = 'EMFRS System';
    workbook.created = new Date();
    workbook.modified = new Date();

    const worksheet = workbook.addWorksheet('ทะเบียนครุภัณฑ์', {
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: {
          left: 0.5,
          right: 0.5,
          top: 0.75,
          bottom: 0.75,
          header: 0.3,
          footer: 0.3,
        },
      },
      views: [{ showGridLines: true }],
    });

    // Setup column widths
    worksheet.columns = [
      { key: 'index', width: 8 }, // ลำดับที่
      { key: 'acqDate', width: 16 }, // วัน เดือน ปี ที่ได้มา
      { key: 'assetNum', width: 24 }, // หมายเลขครุภัณฑ์
      { key: 'desc', width: 38 }, // รายการ (ยี่ห้อ ชนิด แบบ ขนาดและลักษณะ)
      { key: 'serial', width: 20 }, // หมายเลขประจำเครื่อง
      { key: 'price', width: 18 }, // ราคาต่อหน่วย (บาท)
      { key: 'method', width: 18 }, // วิธีการได้มา
      { key: 'docRef', width: 24 }, // หลักฐานเอกสาร
      { key: 'location', width: 26 }, // ใช้ประจำที่
      { key: 'remarks', width: 20 }, // หมายเหตุ
    ];

    // Define border style
    const thinBorder = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    // Row 1: Header Title
    worksheet.mergeCells('A1:J1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'ทะเบียนคุมทรัพย์สิน (ทะเบียนครุภัณฑ์)';
    titleCell.font = { name: 'Sarabun', size: 16, bold: true };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 30;

    // Row 2: Department and Unit
    worksheet.mergeCells('A2:E2');
    worksheet.mergeCells('F2:J2');
    const deptCell = worksheet.getCell('A2');
    deptCell.value = 'ส่วนราชการ: กรมประชาสัมพันธ์';
    deptCell.font = { name: 'Sarabun', size: 12, bold: true };
    deptCell.alignment = { horizontal: 'left', vertical: 'middle' };

    const unitCell = worksheet.getCell('F2');
    unitCell.value = `หน่วยงาน: ${location ? location.name : 'ทุกหน่วยงาน/สถานที่'}`;
    unitCell.font = { name: 'Sarabun', size: 12, bold: true };
    unitCell.alignment = { horizontal: 'right', vertical: 'middle' };
    worksheet.getRow(2).height = 22;

    // Row 3: Category and Fiscal Year
    worksheet.mergeCells('A3:E3');
    worksheet.mergeCells('F3:J3');
    const catCell = worksheet.getCell('A3');
    catCell.value = `ประเภทครุภัณฑ์: ${category ? `${category.code ? category.code + ' - ' : ''}${category.name}` : 'ทุกประเภท'}`;
    catCell.font = { name: 'Sarabun', size: 12, bold: true };
    catCell.alignment = { horizontal: 'left', vertical: 'middle' };

    const yearCell = worksheet.getCell('F3');
    yearCell.value = `ประจำปีงบประมาณ: ${filterYearThai ? `พ.ศ. ${filterYearThai}` : 'ทั้งหมด'}`;
    yearCell.font = { name: 'Sarabun', size: 12, bold: true };
    yearCell.alignment = { horizontal: 'right', vertical: 'middle' };
    worksheet.getRow(3).height = 22;

    // Blank row 4
    worksheet.getRow(4).height = 10;

    // Row 5: Table Column Headers
    const headers = [
      'ลำดับที่',
      'วัน เดือน ปี\nที่ได้มา',
      'หมายเลขครุภัณฑ์',
      'รายการ\n(ยี่ห้อ ชนิด แบบ ขนาดและลักษณะ)',
      'หมายเลขประจำเครื่อง\n(Serial No.)',
      'ราคาต่อหน่วย\n(บาท)',
      'วิธีการได้มา',
      'หลักฐานเอกสาร',
      'ใช้ประจำที่',
      'หมายเหตุ',
    ];

    const headerRow = worksheet.getRow(5);
    headerRow.height = 36;

    headers.forEach((text, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = text;
      cell.font = { name: 'Sarabun', size: 11, bold: true, color: { argb: 'FF1A202C' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' }, // light slate
      };
      cell.border = thinBorder;
    });

    // Populate Data Rows
    let currentRowIndex = 6;
    let totalPrice = 0;

    assets.forEach((asset, idx) => {
      const row = worksheet.getRow(currentRowIndex);
      row.height = 26;

      const numPrice = asset.price ? Number(asset.price) : 0;
      totalPrice += numPrice;

      row.getCell(1).value = idx + 1; // Index
      row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(2).value = this.formatThaiDate(asset.acquisitionDate); // Acquisition Date
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(3).value = asset.assetNumber; // Asset Number
      row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(4).value = asset.name; // Name / Description
      row.getCell(4).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(5).value = asset.serialNumber || '-'; // Serial Number
      row.getCell(5).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(6).value = numPrice; // Price
      row.getCell(6).numFmt = '#,##0.00';
      row.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };

      row.getCell(7).value = asset.acquisitionMethod || '-'; // Method
      row.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(8).value = asset.documentRef || '-'; // Document ref
      row.getCell(8).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(9).value = asset.location?.name || '-'; // Location
      row.getCell(9).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(10).value = asset.remarks || (asset.status !== 'ACTIVE' ? `สถานะ: ${asset.status}` : '-'); // Remarks
      row.getCell(10).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      // Apply borders and fonts to all 10 cells in the data row
      for (let c = 1; c <= 10; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Sarabun', size: 10 };
        cell.border = thinBorder;
      }

      currentRowIndex++;
    });

    // If no assets found, show an empty placeholder row
    if (assets.length === 0) {
      worksheet.mergeCells(`A${currentRowIndex}:J${currentRowIndex}`);
      const emptyCell = worksheet.getCell(`A${currentRowIndex}`);
      emptyCell.value = 'ไม่พบข้อมูลครุภัณฑ์ตามเงื่อนไขที่ระบุ';
      emptyCell.font = { name: 'Sarabun', size: 11, italic: true };
      emptyCell.alignment = { horizontal: 'center', vertical: 'middle' };
      for (let c = 1; c <= 10; c++) {
        worksheet.getRow(currentRowIndex).getCell(c).border = thinBorder;
      }
      worksheet.getRow(currentRowIndex).height = 28;
      currentRowIndex++;
    }

    // Total Row
    worksheet.mergeCells(`A${currentRowIndex}:E${currentRowIndex}`);
    const totalLabelCell = worksheet.getCell(`A${currentRowIndex}`);
    totalLabelCell.value = 'รวมมูลค่าทั้งสิ้น';
    totalLabelCell.font = { name: 'Sarabun', size: 11, bold: true };
    totalLabelCell.alignment = { horizontal: 'right', vertical: 'middle' };

    const totalValueCell = worksheet.getCell(`F${currentRowIndex}`);
    totalValueCell.value = totalPrice;
    totalValueCell.numFmt = '#,##0.00';
    totalValueCell.font = { name: 'Sarabun', size: 11, bold: true };
    totalValueCell.alignment = { horizontal: 'right', vertical: 'middle' };

    for (let c = 1; c <= 10; c++) {
      const cell = worksheet.getRow(currentRowIndex).getCell(c);
      cell.border = thinBorder;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8FAFC' },
      };
    }
    worksheet.getRow(currentRowIndex).height = 26;
    currentRowIndex++;

    // Spacer before signature block
    currentRowIndex += 2;

    // Footer Signature block
    // Left column: ประธานกรรมการ (Chairman)
    // Right column: กรรมการ (Committee members)
    const sigRow1 = currentRowIndex;
    worksheet.getCell(`B${sigRow1}`).value = '(ลงชื่อ) ................................................................ ประธานกรรมการ';
    worksheet.getCell(`B${sigRow1}`).font = { name: 'Sarabun', size: 11 };

    worksheet.getCell(`G${sigRow1}`).value = '(ลงชื่อ) ................................................................ กรรมการ';
    worksheet.getCell(`G${sigRow1}`).font = { name: 'Sarabun', size: 11 };

    const sigRow2 = sigRow1 + 1;
    worksheet.getCell(`B${sigRow2}`).value = '       (............................................................)';
    worksheet.getCell(`B${sigRow2}`).font = { name: 'Sarabun', size: 11 };

    worksheet.getCell(`G${sigRow2}`).value = '       (............................................................)';
    worksheet.getCell(`G${sigRow2}`).font = { name: 'Sarabun', size: 11 };

    const sigRow3 = sigRow2 + 1;
    worksheet.getCell(`B${sigRow3}`).value = 'ตำแหน่ง ................................................................';
    worksheet.getCell(`B${sigRow3}`).font = { name: 'Sarabun', size: 11 };

    worksheet.getCell(`G${sigRow3}`).value = 'ตำแหน่ง ................................................................';
    worksheet.getCell(`G${sigRow3}`).font = { name: 'Sarabun', size: 11 };

    const sigRow4 = sigRow3 + 2;
    worksheet.getCell(`G${sigRow4}`).value = '(ลงชื่อ) ................................................................ กรรมการ';
    worksheet.getCell(`G${sigRow4}`).font = { name: 'Sarabun', size: 11 };

    const sigRow5 = sigRow4 + 1;
    worksheet.getCell(`G${sigRow5}`).value = '       (............................................................)';
    worksheet.getCell(`G${sigRow5}`).font = { name: 'Sarabun', size: 11 };

    const sigRow6 = sigRow5 + 1;
    worksheet.getCell(`G${sigRow6}`).value = 'ตำแหน่ง ................................................................';
    worksheet.getCell(`G${sigRow6}`).font = { name: 'Sarabun', size: 11 };

    return {
      workbook,
      filename: `asset-register-${filterYearThai || 'all'}.xlsx`,
    };
  }
}

module.exports = new ReportService();
