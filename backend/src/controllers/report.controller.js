const reportService = require('../services/report.service');

class ReportController {
  async exportExcel(req, res, next) {
    try {
      const { year, categoryId, locationId } = req.query;

      const { workbook, filename } = await reportService.generateAssetRegisterExcel({
        year,
        categoryId,
        locationId,
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(filename)}"`
      );

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ReportController();
