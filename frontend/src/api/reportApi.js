import apiClient from './axios';

export const reportApi = {
  /**
   * Preview report data in table (12 columns matching the exported form)
   */
  getReportPreview: async (params = {}) => {
    const response = await apiClient.get('/reports/preview', { params });
    return response.data;
  },

  /**
   * รายการปีงบประมาณที่มีข้อมูลอยู่จริง (พ.ศ.)
   */
  getFiscalYears: async () => {
    const response = await apiClient.get('/reports/fiscal-years');
    return response.data;
  },

  /**
   * Export the official .xlsx report
   */
  exportReport: async (params = {}) => {
    const response = await apiClient.get('/reports/export-excel', {
      params,
      responseType: 'blob',
    });
    return response;
  },

  /**
   * ส่งออก "เล่มทะเบียน" ตามโครงใน DB (ส่วนที่ 1 → ไฟล์ 03, ส่วนที่ 2 → ไฟล์ 04)
   */
  exportBook: async ({ part, fiscalYear }) => {
    const response = await apiClient.get('/reports/export-book', {
      params: { part, fiscalYear },
      responseType: 'blob',
    });
    return response;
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
