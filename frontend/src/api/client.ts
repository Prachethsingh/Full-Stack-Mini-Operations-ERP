import axios from 'axios';
import { DEMO_MODE, demoAdapter } from './demo';

// Empty string fallback ensures requests use the Vite dev proxy (/api → backend:8000)
// Set VITE_API_URL explicitly in production or when bypassing the proxy
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Demo builds (VITE_DEMO_MODE=true) answer from the in-memory store in
  // demo.ts; normal builds talk to the real backend, unchanged.
  ...(DEMO_MODE ? { adapter: demoAdapter } : {}),
});

// Request interceptor — attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('erp_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — handle 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('erp_token');
      localStorage.removeItem('erp_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
