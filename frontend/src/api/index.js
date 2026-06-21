import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data?.error || error.message);
    return Promise.reject(error);
  }
);

export const usersApi = {
  list: (role) => api.get('/users', { params: { role } }).then(r => r.data),
  get: (id) => api.get(`/users/${id}`).then(r => r.data),
  create: (data) => api.post('/users', data).then(r => r.data),
  getParticipationHistory: (id) => api.get(`/users/${id}/participation-history`).then(r => r.data)
};

export const activitiesApi = {
  list: (params) => api.get('/activities', { params }).then(r => r.data),
  get: (id) => api.get(`/activities/${id}`).then(r => r.data),
  create: (data) => api.post('/activities', data).then(r => r.data),
  updateStatus: (id, status) => api.put(`/activities/${id}/status`, { status }).then(r => r.data),
  getRegistrations: (id) => api.get(`/activities/${id}/registrations`).then(r => r.data),
  getVolunteers: (id) => api.get(`/activities/${id}/volunteers`).then(r => r.data)
};

export const registrationsApi = {
  list: (params) => api.get('/registrations', { params }).then(r => r.data),
  get: (id) => api.get(`/registrations/${id}`).then(r => r.data),
  create: (data) => api.post('/registrations', data).then(r => r.data),
  cancel: (id) => api.put(`/registrations/${id}/cancel`).then(r => r.data)
};

export const checkInsApi = {
  list: (params) => api.get('/check-ins', { params }).then(r => r.data),
  create: (data) => api.post('/check-ins', data).then(r => r.data),
  bulkCreate: (data) => api.post('/check-ins/bulk', data).then(r => r.data)
};

export const volunteerAssignmentsApi = {
  list: (params) => api.get('/volunteer-assignments', { params }).then(r => r.data),
  getByVolunteer: (volunteerId, activityId) =>
    api.get(`/volunteer-assignments/volunteer/${volunteerId}`, { params: { activity_id: activityId } }).then(r => r.data),
  create: (data) => api.post('/volunteer-assignments', data).then(r => r.data),
  remove: (id) => api.delete(`/volunteer-assignments/${id}`).then(r => r.data)
};

export const participationRecordsApi = {
  list: (params) => api.get('/participation-records', { params }).then(r => r.data),
  get: (id) => api.get(`/participation-records/${id}`).then(r => r.data),
  create: (data) => api.post('/participation-records', data).then(r => r.data),
  update: (id, data) => api.put(`/participation-records/${id}`, data).then(r => r.data),
  autoFill: (activityId, filledBy) =>
    api.post(`/participation-records/auto-fill/${activityId}`, { filled_by: filledBy }).then(r => r.data),
  getRecommendations: (elderId) =>
    api.get(`/participation-records/elder/${elderId}/recommendations`).then(r => r.data)
};

export default api;
