import apiClient from './axios';

export const reportApi = {
  /**
   * Preview report data in table
   */
  getReportPreview: async (params = {}) => {
    try {
      const response = await apiClient.get('/reports/preview', { params });
      return response.data;
    } catch {
      // Fallback: fetch assets with the same filters
      const response = await apiClient.get('/assets', {
        params: {
          ...params,
          limit: 50,
        },
      });
      return response.data;
    }
  },

  /**
   * Export Excel or CSV file
   */
  exportReport: async (params = {}) => {
    // Attempt GET first
    try {
      const response = await apiClient.get('/reports/export', {
        params,
        responseType: 'blob',
      });
      return response;
    } catch {
      // If GET failed, try POST
      const postRes = await apiClient.post('/reports/export', params, {
        responseType: 'blob',
      });
      return postRes;
    }
  },

  /**
   * Helper to trigger file download in browser
   */
  downloadBlob: (blobData, defaultFileName = 'รายงานครุภัณฑ์.xlsx') => {
    const blob = new Blob([blobData], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = defaultFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 100);
  },
};

export default reportApi;

