import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8081',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor to add environment ID if set
api.interceptors.request.use(config => {
  const activeEnvId = localStorage.getItem('activeEnvironmentId');
  // We can also add it to headers if the backend supports it, 
  // but for now we follow the path structure: /api/v1/environments/{id}/...
  return config;
});

export default api;

export const setAuthToken = (token: string | undefined) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};
