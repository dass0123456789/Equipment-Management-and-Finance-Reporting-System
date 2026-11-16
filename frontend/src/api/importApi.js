import apiClient from './axios';

export const importApi = {
  /**
   * แกะไฟล์แบบทะเบียนครุภัณฑ์เพื่อแสดงตัวอย่าง (ไม่เขียนฐานข้อมูล)
   */
  preview: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/imports/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return response.data;
  },

  /**
   * แกะไฟล์และบันทึกลงฐานข้อมูลจริง (upsert ตามเลขครุภัณฑ์)
   */
  commit: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post('/imports/commit', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
    });
    return response.data;
  },
};

export default importApi;
