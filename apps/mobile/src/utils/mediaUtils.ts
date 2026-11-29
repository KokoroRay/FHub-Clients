import { Config } from '../constants/config';

// Chuẩn hóa đường dẫn media (localhost, /storage, đường dẫn tương đối) thành URL API đầy đủ, đồng bộ với Web FE
export function normalizeMediaUrl(url?: string | null): string {
  if (!url || !url.trim()) return '';
  let path = url.trim();
  // Giữ nguyên các URI cục bộ (blob, data, file)
  if (/^(blob:|data:|file:)/i.test(path)) return path;

  // Chuẩn hóa URL từ môi trường dev nội bộ hoặc /storage về prefix /api/content/media/
  path = path.replace(
    /^https?:\/\/(?:localhost|127\.0\.0\.1):(?:5004|5121)\/(?:api\/content\/media\/|storage\/)?/i,
    '/api/content/media/'
  );
  path = path.replace(/^\/storage\//, '/api/content/media/');
  path = path.replace(
    /^https?:\/\/(?:www\.|ops\.|admin\.|api\.)?fhub\.com\.vn(\/api\/content\/media\/)/i,
    '$1'
  );

  // Giữ nguyên URL bên ngoài đã có đầy đủ protocol http/https
  if (/^https?:\/\//i.test(path)) return path;

  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  if (!path.startsWith('/api/content/media/')) {
    path = '/api/content/media' + path;
  }

  const base = (Config.gatewayUrl || 'https://api.fhub.com.vn')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  return base + path;
}
