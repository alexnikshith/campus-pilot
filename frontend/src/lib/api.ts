import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ApiErrorEnvelope } from '../types';

export const TOKEN_STORAGE_KEY = 'placementpilot_token';
export const USER_STORAGE_KEY = 'placementpilot_user';

const baseURL = import.meta.env.VITE_API_URL || '/api/v1';

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request Interceptor: Attach Bearer token from tab-isolated sessionStorage
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (token && token !== 'undefined' && token !== 'null' && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Unwrap response envelope and capture standard errors
apiClient.interceptors.response.use(
  (response) => {
    // If the server returned our standardized envelope, return it directly
    return response;
  },
  (error: AxiosError<ApiErrorEnvelope>) => {
    if (error.response?.status === 401) {
      // Token is invalid or expired for this tab only
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      // Dispatch custom event so AuthContext or navigation can react
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }

    const details = error.response?.data?.error?.details;
    const firstValidationMsg =
      Array.isArray(details) && details.length > 0 && details[0]?.message
        ? details[0].message
        : undefined;
    const serverMessage = firstValidationMsg || error.response?.data?.error?.message;
    const fallbackMessage = error.message || 'An unexpected network error occurred';
    const cleanError = new Error(serverMessage || fallbackMessage);
    (cleanError as any).status = error.response?.status;
    (cleanError as any).code = error.response?.data?.error?.code;
    (cleanError as any).details = details;

    return Promise.reject(cleanError);
  }
);

export default apiClient;
