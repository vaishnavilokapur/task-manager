import axiosClient from './axiosClient';

export const dashboardApi = {
  async getStats() {
    const { data } = await axiosClient.get('/dashboard/stats');
    return data.data;
  },
};

