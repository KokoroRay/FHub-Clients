import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Config, resolveApiUrl } from '../../constants/config';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

// Đăng ký listener nhận thông báo khi phiên đăng nhập hết hạn (401)
export function subscribeUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

// Phát sự kiện hết hạn phiên đăng nhập tới tất cả listener đã đăng ký
function emitUnauthorized() {
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Bỏ qua lỗi từ các listener
    }
  });
}

// Instance Axios dùng chung cho toàn bộ lời gọi API
export const apiClient = axios.create({
  timeout: Config.timeout,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: phân giải URL động và đính kèm JWT / header định danh người dùng
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Chuyển đổi đường dẫn tương đối /api thành URL đầy đủ theo cấu hình
    if (config.url && config.url.startsWith('/api')) {
      config.url = resolveApiUrl(config.url);
    }

    try {
      // Đính kèm Bearer JWT từ AsyncStorage nếu có
      const token = await AsyncStorage.getItem('fhub_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Đính kèm header X-User-Id và X-Governance-Account-Id từ thông tin người dùng đã lưu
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
          // Bỏ qua lỗi parse JSON người dùng
        }
      }
    } catch (e) {
      console.warn('[ApiClient Request] AsyncStorage read error:', e);
    }

    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

// Mở rộng cấu hình Axios để đánh dấu request đã thử retry sau khi refresh token
interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

// Xử lý hàng đợi các request đang chờ trong lúc refresh token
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

// Xóa dữ liệu phiên trong AsyncStorage và thông báo đăng xuất
async function clearSessionAndNotify() {
  await AsyncStorage.multiRemove(['fhub_token', 'fhub_refresh_token', 'fhub_user']);
  emitUnauthorized();
}

// Response interceptor: tự động refresh token khi gặp lỗi 401 và đồng bộ với AuthContext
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

      // Không tự động refresh đối với các endpoint xác thực
      if (isAuthEndpoint) {
        return Promise.reject(error);
      }

      // Nếu request đã từng retry mà vẫn 401 thì hủy phiên đăng nhập
      if (originalRequest._retry) {
        await clearSessionAndNotify();
        return Promise.reject(error);
      }

      const refreshToken = await AsyncStorage.getItem('fhub_refresh_token');
      if (!refreshToken) {
        await clearSessionAndNotify();
        return Promise.reject(error);
      }

      // Nếu đang có tiến trình refresh khác chạy, đưa request vào hàng đợi chờ token mới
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
        // Gọi API làm mới JWT bằng refresh token hiện tại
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

        // Lưu token mới vào AsyncStorage và tiếp tục thực thi các request đang chờ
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
        // Refresh thất bại: từ chối toàn bộ hàng đợi và xóa phiên đăng nhập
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
