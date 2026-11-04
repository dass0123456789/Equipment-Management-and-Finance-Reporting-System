const qrCodeService = require('../services/qrcode.service');
const { successResponse } = require('../utils/apiResponse');

class QrCodeController {
  async getQrCode(req, res, next) {
    try {
      const { assetNumber } = req.params;
      const download = req.query.download === 'true';

      const result = await qrCodeService.generateAssetQr(assetNumber);

      if (download) {
        // Sanitize assetNumber for filename
        const safeFilename = assetNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Content-Disposition', `attachment; filename="qr-${safeFilename}.png"`);
        return res.send(result.buffer);
      }

      return successResponse(
        res,
        {
          assetNumber: result.asset.assetNumber,
          name: result.asset.name,
          qrCode: result.dataUrl,
        },
        'QR code generated successfully'
      );
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new QrCodeController();
