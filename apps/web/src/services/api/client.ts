import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { isOperatorSessionExpired, triggerAutoLogout } from '../../utils/tokenManager';

// URL API gốc: dùng proxy của Vite ở môi trường dev hoặc đường dẫn tương đối / biến môi trường
const rawBaseUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = rawBaseUrl === '/api' ? '' : rawBaseUrl.replace(/\/api$/, '');

// Instance Axios dùng chung cho toàn bộ ứng dụng web
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request Interceptor gắn JWT token và header định danh quản trị vào mỗi request
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Bắt buộc giới hạn thời hạn phiên tối đa 1 ngày đối với tài khoản vận hành/nhân sự/admin
    if (isOperatorSessionExpired()) {
      triggerAutoLogout('OPERATOR_EXPIRED_1_DAY');
      return Promise.reject(new Error('Phiên làm việc của tài khoản vận hành đã hết hạn sau 1 ngày.'));
    }

    const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Chỉ gắn ID tài khoản quản trị khi đã có token xác thực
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
          // Bỏ qua lỗi parse JSON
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

// Xử lý hàng đợi các request bị lỗi 401 trong lúc đang làm mới token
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

// Xóa thông tin xác thực và kích hoạt tự động đăng xuất
const clearAuthAndRedirect = (reason: 'TOKEN_EXPIRED' | 'OPERATOR_EXPIRED_1_DAY' | 'UNAUTHORIZED' = 'TOKEN_EXPIRED') => {
  triggerAutoLogout(reason);
};

// Trích xuất thông điệp lỗi dễ đọc từ phản hồi AxiosError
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

// Response Interceptor tự động làm mới token ngầm khi gặp lỗi 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; title?: string; errors?: Record<string, string[]> }>) => {
    const originalRequest = error.config as CustomAxiosRequestConfig | undefined;

    // Kiểm tra nếu lỗi trả về là 401 Unauthorized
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

      // Nếu đã thử lại trước đó hoặc đây là endpoint xác thực thì xóa phiên và chuyển hướng
      if (isAuthEndpoint || originalRequest._retry) {
        clearAuthAndRedirect('UNAUTHORIZED');
        return Promise.reject(extractErrorMessage(error));
      }

      const accessToken =
        localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
      const refreshToken =
        localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');

      // Nếu là khách vãng lai (chưa đăng nhập, không có token) thì không kích hoạt đăng xuất/chuyển hướng
      if (!accessToken && !refreshToken) {
        return Promise.reject(extractErrorMessage(error));
      }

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
