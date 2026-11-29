import { Platform } from 'react-native';

// Cấu hình API cho FHub Mobile (mặc định trỏ tới API Gateway production https://api.fhub.com.vn)

// Địa chỉ host mặc định khi chạy môi trường dev (Android Emulator dùng 10.0.2.2)
export const DEFAULT_DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

// Chuẩn hóa URL API từ biến môi trường, loại bỏ dấu '/' thừa và hậu tố '/api'
const ENV_API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://api.fhub.com.vn')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// Đối tượng cấu hình chế độ kết nối (gateway / direct), cổng các microservice và timeout
export const Config = {
  mode: 'gateway' as 'gateway' | 'direct',
  gatewayUrl: ENV_API_URL,
  prodGatewayUrl: 'https://api.fhub.com.vn',

  services: {
    host: DEFAULT_DEV_HOST,
    identityPort: 5111,
    taxonomyPort: 5255,
    governancePort: 5249,
    contentPort: 5121,
    profilePort: 5267,
    interactionPort: 8081,
    communicationPort: 8082,
    aiPort: 8000,
  },

  timeout: 15000,
};

// Tạo URL API đầy đủ từ đường dẫn tương đối (hỗ trợ cả chế độ Gateway và gọi trực tiếp từng microservice)
export function resolveApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  if (Config.mode === 'gateway') {
    return `${Config.gatewayUrl}${cleanPath}`;
  }

  // Định tuyến theo prefix endpoint tới cổng microservice tương ứng ở chế độ direct
  const host = Config.services.host;

  if (cleanPath.startsWith('/api/auth') || cleanPath.startsWith('/api/identity') || cleanPath.startsWith('/api/users') || cleanPath.startsWith('/api/staff')) {
    return `http://${host}:${Config.services.identityPort}${cleanPath}`;
  }
  if (
    cleanPath.startsWith('/api/courses') ||
    cleanPath.startsWith('/api/course-nodes') ||
    cleanPath.startsWith('/api/campuses') ||
    cleanPath.startsWith('/api/majors') ||
    cleanPath.startsWith('/api/specializations') ||
    cleanPath.startsWith('/api/semantic-tags') ||
    cleanPath.startsWith('/api/taxonomy')
  ) {
    return `http://${host}:${Config.services.taxonomyPort}${cleanPath}`;
  }
  if (
    cleanPath.startsWith('/api/student/support-tickets') ||
    cleanPath.startsWith('/api/support-tickets') ||
    cleanPath.startsWith('/api/governance') ||
    cleanPath.startsWith('/api/reports') ||
    cleanPath.startsWith('/api/moderation')
  ) {
    return `http://${host}:${Config.services.governancePort}${cleanPath}`;
  }
  if (
    cleanPath.startsWith('/api/content') ||
    cleanPath.startsWith('/api/articles') ||
    cleanPath.startsWith('/api/workflows') ||
    cleanPath.startsWith('/api/study-materials') ||
    cleanPath.startsWith('/api/news')
  ) {
    return `http://${host}:${Config.services.contentPort}${cleanPath}`;
  }
  if (cleanPath.startsWith('/api/profiles') || cleanPath.startsWith('/api/profile')) {
    return `http://${host}:${Config.services.profilePort}${cleanPath}`;
  }
  if (
    cleanPath.startsWith('/api/reputation') ||
    cleanPath.startsWith('/api/badges') ||
    cleanPath.startsWith('/api/interactions') ||
    cleanPath.startsWith('/api/bookmarks') ||
    cleanPath.startsWith('/api/votes')
  ) {
    return `http://${host}:${Config.services.interactionPort}${cleanPath}`;
  }
  if (cleanPath.startsWith('/api/communication')) {
    return `http://${host}:${Config.services.communicationPort}${cleanPath}`;
  }
  if (cleanPath.startsWith('/api/ai')) {
    return `http://${host}:${Config.services.aiPort}${cleanPath}`;
  }

  return `${Config.gatewayUrl}${cleanPath}`;
}

// Tạo URL WebSocket (ws/wss) cho kết nối realtime
export function resolveWsUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (Config.mode === 'gateway') {
    const wsBase = Config.gatewayUrl.replace(/^http/, 'ws');
    return `${wsBase}${cleanPath}`;
  }
  return `ws://${Config.services.host}:${Config.services.communicationPort}${cleanPath}`;
}
