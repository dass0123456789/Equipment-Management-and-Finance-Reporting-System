import apiClient from './axios';

export const assetApi = {
  getAssets: async (params = {}) => {
    // params: { page, limit, search, categoryId, equipmentTypeId, locationId, fiscalYear, status }
    const response = await apiClient.get('/assets', { params });
    return response.data;
  },

  getAssetById: async (id) => {
    const response = await apiClient.get(`/assets/${id}`);
    return response.data;
  },

  createAsset: async (data) => {
    const response = await apiClient.post('/assets', data);
    return response.data;
  },

  updateAsset: async (id, data) => {
    const response = await apiClient.put(`/assets/${id}`, data);
    return response.data;
  },

  deleteAsset: async (id) => {
    const response = await apiClient.delete(`/assets/${id}`);
    return response.data;
  },

  getRecentAssets: async (limit = 10, params = {}) => {
    try {
      const response = await apiClient.get('/assets/recent', {
        params: { limit, ...params },
      });
      return response.data;
    } catch {
      // Fallback if /assets/recent isn't explicitly defined
      const fallback = await apiClient.get('/assets', {
        params: { limit, page: 1, ...params },
      });
      return fallback.data;
    }
  },

  getAssetStats: async (params = {}) => {
    try {
      const response = await apiClient.get('/assets/stats', { params });
      return response.data;
    } catch {
      // Fallback: try fetching assets to summarize (limit สูงสุดที่ validator รองรับ)
      const fallback = await apiClient.get('/assets', {
        params: { limit: 100, ...params },
      });
      const items = Array.isArray(fallback.data)
        ? fallback.data
        : fallback.data?.data || fallback.data?.items || [];

      const stats = {
        total: items.length,
        active: items.filter((a) => a.status === 'ACTIVE' || !a.status).length,
        repairing: items.filter((a) => a.status === 'REPAIRING').length,
        disposed: items.filter((a) => a.status === 'DISPOSED').length,
        totalValue: items.reduce((sum, a) => sum + Number(a.price || 0), 0),
      };
      return { data: stats };
    }
  },
};

export default assetApi;
