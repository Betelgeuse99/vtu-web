import axios from 'axios';
import { getSession, setSession, clearAuth, isRemembered } from '../utils/storage';

// Render is decommissioned — everything now runs on Supabase Edge Functions
// (same base URL the Android app uses). Configurable via VITE_BACKEND_URL only
// for local overrides; the default is the live Supabase project.
const SUPABASE_FUNCTIONS_URL = 'https://lraryzkamshicildghdv.supabase.co/functions/v1';

const API = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || SUPABASE_FUNCTIONS_URL,
  headers: { 'Content-Type': 'application/json' },
  // Must comfortably exceed the server's worst-case purchase path: cold start
  // + auth + wallet debit + provider call (25s) + ledger write. At 35s a slow
  // provider made the client abort while the server still completed the order.
  timeout: 75000,
});

API.interceptors.request.use((config) => {
  const session = getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const session = getSession();
        if (session?.refresh_token) {
          const res = await axios.post(
            `${API.defaults.baseURL}/auth/refresh`,
            { refresh_token: session.refresh_token },
            { timeout: 20000 }
          );
          if (res.data.success) {
            const newSession = { ...session, ...res.data.session };
            // Preserve the user's "Remember Me" choice instead of always
            // writing the refreshed session to localStorage.
            setSession(newSession, isRemembered());
            originalRequest.headers.Authorization = `Bearer ${res.data.session.access_token}`;
            return API(originalRequest);
          }
          // Refresh endpoint answered but rejected the refresh token: the
          // session is genuinely dead.
          clearAuth();
          window.location.hash = '#/login';
        }
      } catch (refreshErr) {
        // Only a definitive rejection (4xx) means the session is invalid.
        // A network blip/timeout during refresh must never log the user out
        // (or reload the app) in the middle of a purchase.
        const status = refreshErr?.response?.status;
        if (status && status >= 400 && status < 500) {
          clearAuth();
          window.location.hash = '#/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default API;
