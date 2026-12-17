import axiosClient from './axiosClient';

export const authApi = {
  async register(payload) {
    const { data } = await axiosClient.post('/auth/register', payload);
    return data.data;
  },

  async login(payload) {
    const { data } = await axiosClient.post('/auth/login', payload);
    return data.data;
  },

  async getCurrentUser() {
    const { data } = await axiosClient.get('/auth/me');
    return data.data;
  },

  async logout() {
    const { data } = await axiosClient.post('/auth/logout');
    return data;
  },
};

