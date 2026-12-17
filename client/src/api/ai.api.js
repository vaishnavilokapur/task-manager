import axiosClient from './axiosClient';

export const aiApi = {
  async generateDescription(payload) {
    const { data } = await axiosClient.post('/ai/generate-description', payload);
    return data.data;
  },

  async breakdownTask(payload) {
    const { data } = await axiosClient.post('/ai/breakdown-task', payload);
    return data.data;
  },

  async getSuggestions() {
    const { data } = await axiosClient.get('/ai/suggestions');
    return data.data;
  },
};

