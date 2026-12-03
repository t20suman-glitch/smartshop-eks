import axios from "axios";

export const AUTH_TOKEN_KEY = "smartshop_access_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json"
  }
});

// Automatically attach JWT to protected API requests
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
