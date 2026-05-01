import axios from 'axios';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
const AUTH_TOKEN_STORAGE_KEY = 'pf_auth_token';

const api = axios.create({
  // Default to same-origin so Vite proxy handles /api in dev (works for LAN and localhost).
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor to add environment ID if set
api.interceptors.request.use(config => {
  const activeEnvId = localStorage.getItem('activeEnvironmentId');
  const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

  if (storedToken) {
    config.headers = config.headers ?? {};
    if (!config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${storedToken}`;
    }
  }

  // We can also add it to headers if the backend supports it, 
  // but for now we follow the path structure: /api/v1/environments/{id}/...
  return config;
});

export default api;

export const setAuthToken = (token: string | undefined) => {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    delete api.defaults.headers.common['Authorization'];
  }
};
