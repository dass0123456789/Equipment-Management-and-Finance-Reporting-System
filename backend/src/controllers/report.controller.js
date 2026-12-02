const reportService = require('../services/report.service');
const registerReportService = require('../services/register-report.service');
const { successResponse, errorResponse } = require('../utils/apiResponse');

class ReportController {
  /**
   * GET /api/reports/fiscal-years — รายการปีงบประมาณที่มีข้อมูลอยู่จริง (จาก acquisitionDate)
   */
  async fiscalYears(req, res, next) {
    try {
      const years = await reportService.getAvailableFiscalYears();
      return successResponse(res, years, 'Available fiscal years retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async preview(req, res, next) {
    try {
      const assets = await reportService.getPreviewAssets(req.query);
      return successResponse(res, assets, 'Report preview retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async exportExcel(req, res, next) {
    try {
      const { fiscalYear, year, categoryId, locationId, equipmentTypeId, status } = req.query;
      const resolvedFiscalYear = fiscalYear || year;

      // บังคับเฉพาะปีงบประมาณ (ชื่อไฟล์ผูกกับปีงบฯ) — ประเภท/หน่วยงานเป็นตัวคัดกรอง ไม่บังคับ
      if (!resolvedFiscalYear) {
        return errorResponse(res, 'กรุณาระบุปีงบประมาณก่อนส่งออก', 400);
      }

      const { buffer, filename } = await reportService.generateAssetRegisterExcel({
        fiscalYear: resolvedFiscalYear,
        categoryId,
        locationId,
        equipmentTypeId,
        status,
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="asset-register.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`
      );
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

      return res.send(buffer);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/reports/export-book?part=1|2|3&fiscalYear=2568
   * ส่งออก "เล่มทะเบียน" ตามโครงใน DB (1 → ไฟล์ 03, 2 → ไฟล์ 04, 3 (ตัดโอน) → ไฟล์ 05)
   */
  async exportBook(req, res, next) {
    try {
      const { part, fiscalYear, year } = req.query;
      const partNumber = Number(part);
      if (![1, 2, 3].includes(partNumber)) {
        return errorResponse(res, 'กรุณาระบุส่วนของเล่มเป็น 1, 2 หรือ 3 (ตัดโอน)', 400);
      }

      const resolvedFiscalYear = fiscalYear || year;
      if (!resolvedFiscalYear) {
        return errorResponse(res, 'กรุณาระบุปีงบประมาณก่อนส่งออก', 400);
      }

      const { buffer, filename, stats } = await registerReportService.generateBookExcel({
        part: partNumber,
        fiscalYear: resolvedFiscalYear,
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="register-book.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`
      );
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Book-Stats');
      res.setHeader('X-Book-Stats', JSON.stringify(stats));

      return res.send(buffer);
    } catch (error) {
      if (!error.statusCode) error.statusCode = 500;
      next(error);
    }
  }
}

module.exports = new ReportController();
