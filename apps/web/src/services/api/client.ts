import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { isOperatorSessionExpired, triggerAutoLogout } from '../../utils/tokenManager';

// Base API URL: uses Vite proxy in development or relative path / custom env URL
const rawBaseUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = rawBaseUrl === '/api' ? '' : rawBaseUrl.replace(/\/api$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

/*
 * LUỒNG GỬI & LÀM MỚI JWT TOKEN - AXIOS INTERCEPTOR (`client.ts`, TỪ TRÊN XUỐNG DƯỚI):
 * 1. Request Interceptor (Chiều đi):
 *    - Kiểm tra `isOperatorSessionExpired()` -> nếu quá 24h thì chặn request và auto-logout.
 *    - Lấy `fhub_token` từ `localStorage`/`sessionStorage` -> tự động gắn vào header `Authorization: Bearer <token>` (kèm `X-Governance-Account-Id`, `X-User-Id`).
 * 2. Response Interceptor (Chiều về - Silent Refresh khi gặp `401`):
 *    - Nếu API trả `401` (Access Token hết hạn): đưa các request lỗi đồng thời vào `failedQueue` (tránh gọi refresh trùng lặp).
 *    - Gọi `POST /api/auth/refresh` kèm `fhub_refresh_token` lên `identity-service` để xin `newAccessToken` & `newRefreshToken`.
 *    - Lưu token mới vào storage, giải phóng `failedQueue` và tự động gửi lại request ban đầu; nếu refresh thất bại thì xóa phiên (`TOKEN_EXPIRED`).
 */

// Request interceptor for attaching auth token and admin governance headers
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Strictly enforce 1-day maximum lifespan for operational/staff/admin accounts
    if (isOperatorSessionExpired()) {
      triggerAutoLogout('OPERATOR_EXPIRED_1_DAY');
      return Promise.reject(new Error('Phiên làm việc của tài khoản vận hành đã hết hạn sau 1 ngày.'));
    }

    const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Attach governance account ID only when authenticated
    if (token && config.headers && !config.headers['X-Governance-Account-Id']) {
      const storedUser = localStorage.getItem('fhub_user') || sessionStorage.getItem('fhub_user');
      if (storedUser) {
        try {
          const u = JSON.parse(storedUser);
          const rawId = u.userId ?? u.id;
          if (rawId != null) {
            const cleanId = String(rawId).replace(/\D/g, '');
            if (cleanId) {
              config.headers['X-Governance-Account-Id'] = cleanId;
              if (!config.headers['X-User-Id']) {
                config.headers['X-User-Id'] = cleanId;
              }
            }
          }
        } catch {
          // ignore parse error
        }
      }
    }

    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const clearAuthAndRedirect = (reason: 'TOKEN_EXPIRED' | 'OPERATOR_EXPIRED_1_DAY' | 'UNAUTHORIZED' = 'TOKEN_EXPIRED') => {
  triggerAutoLogout(reason);
};

function extractErrorMessage(error: AxiosError<{ message?: string; detail?: string; title?: string; errors?: Record<string, string[]> }>): Error {
  let message = 'An unexpected error occurred';
  if (error.response?.data) {
    const data = error.response.data;
    if (typeof data === 'string') {
      message = data;
    } else if (data.detail) {
      message = data.detail;
    } else if (data.message) {
      message = data.message;
    } else if (data.title) {
      message = data.title;
    } else if (data.errors) {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey && data.errors[firstKey].length > 0) {
        message = data.errors[firstKey][0];
      }
    }
  } else if (error.message) {
    message = error.message;
  }
  console.warn(`[API Client Error] ${error.config?.method?.toUpperCase()} ${error.config?.url}:`, message);
  const enriched = new Error(message) as Error & { status?: number; response?: AxiosError['response'] };
  enriched.status = error.response?.status;
  enriched.response = error.response;
  return enriched;
}

// Response interceptor with silent token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; title?: string; errors?: Record<string, string[]> }>) => {
    const originalRequest = error.config as CustomAxiosRequestConfig | undefined;

    // Check if error is 401 Unauthorized
    if (error.response?.status === 401 && originalRequest) {
      if (isOperatorSessionExpired()) {
        clearAuthAndRedirect('OPERATOR_EXPIRED_1_DAY');
        return Promise.reject(new Error('Phiên làm việc của tài khoản vận hành đã hết hạn sau 1 ngày.'));
      }
      const requestUrl = originalRequest.url || '';
      const isAuthEndpoint =
        requestUrl.includes('/api/auth/login') ||
        requestUrl.includes('/api/auth/refresh') ||
        requestUrl.includes('/api/auth/2fa/verify') ||
        requestUrl.includes('/api/identity/auth/login') ||
        requestUrl.includes('/api/identity/auth/refresh');

      // If already retried or this was an authentication endpoint, clear & redirect
      if (isAuthEndpoint || originalRequest._retry) {
        clearAuthAndRedirect('UNAUTHORIZED');
        return Promise.reject(extractErrorMessage(error));
      }

      const refreshToken =
        localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');

      if (!refreshToken) {
        clearAuthAndRedirect('TOKEN_EXPIRED');
        return Promise.reject(extractErrorMessage(error));
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(
          `${API_BASE_URL}/api/auth/refresh`,
          { refreshToken },
          {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000,
          }
        );

        const newAccessToken = refreshResponse.data?.data?.accessToken;
        const newRefreshToken = refreshResponse.data?.data?.refreshToken;

        if (newAccessToken) {
          const isSessionOnly = !localStorage.getItem('fhub_token') && !!sessionStorage.getItem('fhub_token');
          const primaryStorage = isSessionOnly ? sessionStorage : localStorage;
          const otherStorage = isSessionOnly ? localStorage : sessionStorage;

          primaryStorage.setItem('fhub_token', newAccessToken);
          if (newRefreshToken) {
            primaryStorage.setItem('fhub_refresh_token', newRefreshToken);
          }
          otherStorage.removeItem('fhub_token');
          otherStorage.removeItem('fhub_refresh_token');

          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          }
          processQueue(null, newAccessToken);
          return apiClient(originalRequest);
        } else {
          throw new Error('Refresh response missing access token');
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        clearAuthAndRedirect('TOKEN_EXPIRED');
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(extractErrorMessage(error));
  }
);
