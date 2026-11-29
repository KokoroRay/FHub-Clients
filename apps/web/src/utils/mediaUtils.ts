const configuredApiUrl = (import.meta.env.VITE_API_URL || 'https://api.fhub.com.vn').trim();

// Chuẩn hóa đường dẫn media (URL local cũ, storage key, URL fhub) thành URL đầy đủ theo API
export function resolveMediaUrl(url: string | undefined, apiUrl: string): string {
  if (!url?.trim()) return '';
  let path = url.trim();
  if (/^(blob:|data:)/i.test(path)) return path;

  // Chuẩn hóa đường dẫn môi trường phát triển cục bộ
  path = path.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1):(?:5004|5121)\/(?:api\/content\/media\/|storage\/)?/i, '/api/content/media/');
  path = path.replace(/^\/storage\//, '/api/content/media/');

  // Chuẩn hóa URL thuộc tên miền fhub.com.vn
  path = path.replace(/^https?:\/\/(?:www\.|ops\.|admin\.|api\.)?fhub\.com\.vn(\/api\/content\/media\/)/i, '$1');

  // Giữ nguyên URL tuyệt đối bên ngoài (vd: avatar Google hoặc CDN ngoài)
  if (/^https?:\/\//i.test(path)) return path;

  // Thêm dấu '/' đầu nếu đường dẫn là storage key tương đối (vd: "articles/...")
  if (!path.startsWith('/')) {
    path = '/' + path;
  }

  // Đảm bảo có tiền tố /api/content/media cho mọi khóa tài nguyên
  if (!path.startsWith('/api/content/media/')) {
    path = '/api/content/media' + path;
  }

  const base = (apiUrl || 'https://api.fhub.com.vn').trim().replace(/\/+$/, '').replace(/\/api$/, '');
  return base + path;
}

// Chuẩn hóa URL media sử dụng VITE_API_URL mặc định của ứng dụng
export function normalizeMediaUrl(url?: string): string {
  return resolveMediaUrl(url, configuredApiUrl);
}

// Danh sách định dạng ảnh cho phép chọn trong input file
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

// Kiểm tra định dạng và dung lượng tệp ảnh trước khi tải lên
export function validateImage(file: File, maxMB = 10): void {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Vui lòng chọn ảnh PNG, JPG, WebP hoặc GIF.');
  }
  if (!file.size || file.size > maxMB * 1024 * 1024) {
    throw new Error('Dung lượng ảnh phải lớn hơn 0 và không vượt quá ' + maxMB + 'MB.');
  }
}
