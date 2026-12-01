import apiClient from './axios';

/**
 * สร้าง FormData สำหรับนำเข้า: ไฟล์ + ตัวเลือก part (1|2) + replaceGroups
 */
const buildFormData = (file, options = {}) => {
  const formData = new FormData();
  formData.append('file', file);
  if (options.part !== undefined && options.part !== null) {
    formData.append('part', String(options.part));
  }
  formData.append('replaceGroups', options.replaceGroups ? 'true' : 'false');
  return formData;
};

export const importApi = {
  /**
   * แกะไฟล์แบบทะเบียนครุภัณฑ์เพื่อแสดงตัวอย่าง (ไม่เขียนฐานข้อมูล)
   * @param {File} file
   * @param {{ part?: 1|2, replaceGroups?: boolean }} options
   */
  preview: async (file, options = {}) => {
    const response = await apiClient.post('/imports/preview', buildFormData(file, options), {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return response.data;
  },

  /**
   * แกะไฟล์และบันทึก Asset + โครงเล่มลงฐานข้อมูล (transaction เดียว)
   * @param {File} file
   * @param {{ part?: 1|2, replaceGroups?: boolean }} options
   */
  commit: async (file, options = {}) => {
    const response = await apiClient.post('/imports/commit', buildFormData(file, options), {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
    });
    return response.data;
  },
};

export default importApi;
