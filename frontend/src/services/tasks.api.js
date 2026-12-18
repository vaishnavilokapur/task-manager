import axiosClient from './axiosClient';

export const tasksApi = {
  async list(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await axiosClient.get('/tasks', { params: cleanParams });
    return data.data;
  },

  async getById(id) {
    const { data } = await axiosClient.get(`/tasks/${id}`);
    return data.data.task;
  },

  async create(payload) {
    const { data } = await axiosClient.post('/tasks', payload);
    return data.data.task;
  },

  async update(id, payload) {
    const { data } = await axiosClient.patch(`/tasks/${id}`, payload);
    return data.data.task;
  },

  async remove(id) {
    const { data } = await axiosClient.delete(`/tasks/${id}`);
    return data.data;
  },
};

