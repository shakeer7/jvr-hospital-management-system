import axios from 'axios';

// When running inside Electron (file:// protocol), the browser cannot use
// relative /api URLs — we must point directly at the local backend server.
const isElectron =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    (window as any).electronDesktop?.isElectron === true);

const api = axios.create({
  baseURL: isElectron ? 'http://127.0.0.1:8000/api' : '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('jvr_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthorized and not already on login, redirect to login
      const hash = window.location.hash;
      if (!hash.includes('login') && !hash.includes('setup') &&
          !window.location.pathname.includes('/login') && !window.location.pathname.includes('/setup')) {
        localStorage.removeItem('jvr_token');
        localStorage.removeItem('jvr_user');
        // Support both hash routing (Electron) and browser routing
        if (isElectron) {
          window.location.hash = '/login';
        } else {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
