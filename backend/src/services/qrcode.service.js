const QRCode = require('qrcode');
const prisma = require('../utils/prisma');

class QrCodeService {
  /**
   * Fetch asset details and generate QR code
   * @param {string} assetNumber 
   * @returns {Promise<{asset: object, dataUrl: string, buffer: Buffer}>}
   */
  async generateAssetQr(assetNumber) {
    const asset = await prisma.asset.findUnique({
      where: { assetNumber },
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });

    if (!asset) {
      const error = new Error(`Asset with number "${assetNumber}" not found`);
      error.statusCode = 404;
      throw error;
    }

    // QR payload contains essential asset information
    const payload = JSON.stringify({
      assetNumber: asset.assetNumber,
      name: asset.name,
      serialNumber: asset.serialNumber || '',
      category: asset.category.name,
      location: asset.location.name,
      status: asset.status,
    });

    const qrOptions = {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      margin: 2,
      width: 300,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    };

    const [dataUrl, buffer] = await Promise.all([
      QRCode.toDataURL(payload, qrOptions),
      QRCode.toBuffer(payload, qrOptions),
    ]);

    return {
      asset,
      dataUrl,
      buffer,
    };
  }
}

module.exports = new QrCodeService();
