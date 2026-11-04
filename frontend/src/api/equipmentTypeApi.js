import apiClient from './axios';

export const equipmentTypeApi = {
  getEquipmentTypes: async (params = {}) => {
    const response = await apiClient.get('/equipment-types', { params });
    return response.data;
  },

  getEquipmentTypeById: async (id) => {
    const response = await apiClient.get(`/equipment-types/${id}`);
    return response.data;
  },

  createEquipmentType: async (data) => {
    const response = await apiClient.post('/equipment-types', data);
    return response.data;
  },

  updateEquipmentType: async (id, data) => {
    const response = await apiClient.put(`/equipment-types/${id}`, data);
    return response.data;
  },

  deleteEquipmentType: async (id) => {
    const response = await apiClient.delete(`/equipment-types/${id}`);
    return response.data;
  },
};

export default equipmentTypeApi;

