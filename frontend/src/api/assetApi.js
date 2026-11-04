import apiClient from './axios';

export const assetApi = {
  getAssets: async (params = {}) => {
    // params: { page, limit, search, categoryId, locationId, status }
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

  getRecentAssets: async (limit = 10) => {
    try {
      const response = await apiClient.get('/assets/recent', { params: { limit } });
      return response.data;
    } catch {
      // Fallback if /assets/recent isn't explicitly defined
      const fallback = await apiClient.get('/assets', { params: { limit, page: 1, sort: 'desc' } });
      return fallback.data;
    }
  },

  getAssetStats: async () => {
    try {
      const response = await apiClient.get('/assets/stats');
      return response.data;
    } catch {
      // Fallback: try fetching all assets to summarize
      const fallback = await apiClient.get('/assets', { params: { limit: 1000 } });
      const items = Array.isArray(fallback.data) 
        ? fallback.data 
        : (fallback.data?.data || fallback.data?.items || []);
      
      const stats = {
        total: items.length,
        active: items.filter(a => a.status === 'ACTIVE' || !a.status).length,
        repairing: items.filter(a => a.status === 'REPAIRING').length,
        disposed: items.filter(a => a.status === 'DISPOSED').length,
      };
      return { data: stats };
    }
  },
};

export default assetApi;

