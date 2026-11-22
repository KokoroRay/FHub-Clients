import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Config, resolveApiUrl } from '../../constants/config';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function subscribeUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function emitUnauthorized() {
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

export const apiClient = axios.create({
  timeout: Config.timeout,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: dynamic URL resolution & real JWT / user-id headers
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (config.url && config.url.startsWith('/api')) {
      config.url = resolveApiUrl(config.url);
    }

    try {
      const token = await AsyncStorage.getItem('fhub_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      const storedUser = await AsyncStorage.getItem('fhub_user');
      if (storedUser && config.headers) {
        try {
          const u = JSON.parse(storedUser);
          const numericId = String(u.userId ?? u.id ?? '').replace(/\D/g, '');
          if (numericId) {
            if (!config.headers['X-Governance-Account-Id']) {
              config.headers['X-Governance-Account-Id'] = numericId;
            }
            if (!config.headers['X-User-Id']) {
              config.headers['X-User-Id'] = numericId;
            }
          }
        } catch {
          // ignore parse error
        }
      }
    } catch (e) {
      console.warn('[ApiClient Request] AsyncStorage read error:', e);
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

async function clearSessionAndNotify() {
  await AsyncStorage.multiRemove(['fhub_token', 'fhub_refresh_token', 'fhub_user']);
  emitUnauthorized();
}

// Response interceptor: Silent refresh token on 401 with guaranteed AuthContext sync
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; title?: string }>) => {
    const originalRequest = error.config as CustomAxiosRequestConfig | undefined;

    if (error.response?.status === 401 && originalRequest) {
      const requestUrl = originalRequest.url || '';
      const isAuthEndpoint =
        requestUrl.includes('/api/auth/login') ||
        requestUrl.includes('/api/auth/register') ||
        requestUrl.includes('/api/auth/refresh') ||
        requestUrl.includes('/api/auth/password-recovery');

      if (isAuthEndpoint) {
        return Promise.reject(error);
      }

      if (originalRequest._retry) {
        await clearSessionAndNotify();
        return Promise.reject(error);
      }

      const refreshToken = await AsyncStorage.getItem('fhub_refresh_token');
      if (!refreshToken) {
        await clearSessionAndNotify();
        return Promise.reject(error);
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
        const refreshUrl = resolveApiUrl('/api/auth/refresh');
        const refreshResponse = await axios.post(
          refreshUrl,
          { refreshToken },
          { headers: { 'Content-Type': 'application/json' }, timeout: Config.timeout }
        );

        const data = refreshResponse.data?.data || refreshResponse.data;
        const newAccessToken = data?.accessToken;
        const newRefreshToken = data?.refreshToken;

        if (!newAccessToken) {
          throw new Error('Refresh response missing accessToken');
        }

        await AsyncStorage.setItem('fhub_token', newAccessToken);
        if (newRefreshToken) {
          await AsyncStorage.setItem('fhub_refresh_token', newRefreshToken);
        }

        processQueue(null, newAccessToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        await clearSessionAndNotify();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
