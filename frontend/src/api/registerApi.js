import apiClient from './axios';

/**
 * Register Layout API — จัดการโครงเล่มทะเบียน (กลุ่ม → แผ่นที่ → ตำแหน่งรายการ)
 */
export const registerApi = {
  /** รายการกลุ่มของเล่ม (part = 1 | 2) */
  getGroups: async (part) => {
    const response = await apiClient.get('/register/groups', { params: { part } });
    return response.data;
  },

  /** หน้าและรายการทั้งหมดของกลุ่มเดียว */
  getGroupPages: async (groupId) => {
    const response = await apiClient.get(`/register/groups/${groupId}/pages`);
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

  /** นำรายการที่ยังไม่ถูกจัดเข้าเล่ม ต่อท้ายกลุ่มสุดท้าย */
  assignUnplaced: async (part) => {
    const response = await apiClient.post('/register/assign-unplaced', { part });
    return response.data;
  },
};

export default registerApi;
