const reportService = require('../services/report.service');
const { successResponse, errorResponse } = require('../utils/apiResponse');

class ReportController {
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

      if (!resolvedFiscalYear || !categoryId || !locationId) {
        return errorResponse(
          res,
          'กรุณาระบุปีงบประมาณ ประเภทครุภัณฑ์ และหน่วยงานก่อนส่งออก',
          400
        );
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
}

module.exports = new ReportController();
