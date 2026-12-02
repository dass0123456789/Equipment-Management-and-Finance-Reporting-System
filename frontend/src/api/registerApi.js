import apiClient from './axios';

/**
 * Register Layout API — จัดการโครงเล่มทะเบียน (กลุ่ม → แผ่นที่ → ตำแหน่งรายการ)
 */
export const registerApi = {
  /** รายการกลุ่มของเล่ม (part = 1 | 2 | 3 (ตัดโอน)) */
  getGroups: async (part) => {
    const response = await apiClient.get('/register/groups', { params: { part } });
    return response.data;
  },

  /** หน้าและรายการทั้งหมดของกลุ่มเดียว */
  getGroupPages: async (groupId) => {
    const response = await apiClient.get(`/register/groups/${groupId}/pages`);
    return response.data;
  },

  /** แผ่นทั้งหมดในช่วงของกลุ่ม + พื้นที่ใช้ไป/เหลือ + ตัวเลือกสร้างแผ่นใหม่ */
  getGroupSlots: async (groupId) => {
    const response = await apiClient.get(`/register/groups/${groupId}/slots`);
    return response.data;
  },

  createGroup: async (payload) => {
    const response = await apiClient.post('/register/groups', payload);
    return response.data;
  },

  updateGroup: async (groupId, payload) => {
    const response = await apiClient.patch(`/register/groups/${groupId}`, payload);
    return response.data;
  },

  deleteGroup: async (groupId) => {
    const response = await apiClient.delete(`/register/groups/${groupId}`);
    return response.data;
  },

  /** อัปเดตเลขแผ่นที่ / ลำดับ / บรรทัดของรายการ */
  updatePlacement: async (placementId, payload) => {
    const response = await apiClient.patch(`/register/placements/${placementId}`, payload);
    return response.data;
  },

  /** แทรกแผ่นที่ใหม่ก่อนแผ่นที่ที่ระบุ */
  insertPage: async (groupId, beforePage) => {
    const response = await apiClient.post(`/register/groups/${groupId}/pages`, { beforePage });
    return response.data;
  },

  /** รายการที่ยังไม่ถูกจัดเข้าเล่มเลย (ไม่มี placement ในทุกส่วน) */
  getUnplaced: async () => {
    const response = await apiClient.get('/register/unplaced');
    return response.data;
  },

  /** นำรายการที่ยังไม่ถูกจัดเข้าเล่มไปต่อท้ายกลุ่มปลายทางที่เลือก */
  assignUnplaced: async ({ part, groupId, assetIds } = {}) => {
    const response = await apiClient.post('/register/assign-unplaced', { part, groupId, assetIds });
    return response.data;
  },

  /** เพิ่มครุภัณฑ์ที่มีอยู่แล้วเข้าเล่ม (เลือกได้ทุกเล่ม รวมเล่มตัดโอน) */
  createPlacement: async (payload) => {
    const response = await apiClient.post('/register/placements', payload);
    return response.data;
  },

  /** นำรายการออกจากเล่ม (ลบเฉพาะ placement ไม่ลบ Asset) */
  deletePlacement: async (placementId) => {
    const response = await apiClient.delete(`/register/placements/${placementId}`);
    return response.data;
  },
};

export default registerApi;
