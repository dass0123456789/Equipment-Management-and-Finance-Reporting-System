import apiClient from './axios';

export const qrcodeApi = {
  /**
   * Request QR Code image or URL from backend
   */
  generateQRCode: async (assetNumber) => {
    try {
      const response = await apiClient.get(`/qrcode/${encodeURIComponent(assetNumber)}`);
      return response.data;
    } catch {
      // Alternative POST endpoint if backend implemented that way
      try {
        const postRes = await apiClient.post('/qrcode/generate', { assetNumber });
        return postRes.data;
      } catch (err) {
        // Fallback: generate a standard QR code URL using public QR API
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(assetNumber)}`;
        return {
          success: true,
          assetNumber,
          qrCodeUrl: qrUrl,
        };
      }
    }
  },

  /**
   * Get raw blob for download
   */
  getQRCodeBlob: async (assetNumber) => {
    try {
      const response = await apiClient.get(`/qrcode/${encodeURIComponent(assetNumber)}/download`, {
        responseType: 'blob',
      });
      return response.data;
    } catch {
      // Fallback: fetch blob from public generator
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(assetNumber)}`;
      const res = await fetch(url);
      return await res.blob();
    }
  },
};

export default qrcodeApi;

