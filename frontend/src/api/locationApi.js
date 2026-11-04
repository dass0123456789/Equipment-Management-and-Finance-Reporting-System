import apiClient from './axios';

export const locationApi = {
  getLocations: async (params = {}) => {
    const response = await apiClient.get('/locations', { params });
    return response.data;
  },

  getLocationById: async (id) => {
    const response = await apiClient.get(`/locations/${id}`);
    return response.data;
  },

  createLocation: async (data) => {
    const response = await apiClient.post('/locations', data);
    return response.data;
  },

  updateLocation: async (id, data) => {
    const response = await apiClient.put(`/locations/${id}`, data);
    return response.data;
  },

  deleteLocation: async (id) => {
    const response = await apiClient.delete(`/locations/${id}`);
    return response.data;
  },
};

export default locationApi;

