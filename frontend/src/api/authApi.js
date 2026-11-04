import apiClient from './axios';

export const authApi = {
  login: async (credentials) => {
    // credentials: { username, password }
    const response = await apiClient.post('/auth/login', credentials);
    return response.data;
  },

  getProfile: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  logout: async () => {
    try {
      const response = await apiClient.post('/auth/logout');
      return response.data;
    } catch {
      // Even if backend logout fails, client will clear tokens
      return { success: true };
    }
  },
};

export default authApi;

