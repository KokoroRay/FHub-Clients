// Tiện ích nhận diện và chuyển đổi chế độ subdomain vận hành (ops.fhub.com.vn, admin.*, ?subdomain=ops, hoặc localStorage)

// Kiểm tra ứng dụng hiện đang chạy ở chế độ subdomain quản trị / vận hành hay không
export const isOpsSubdomain = (): boolean => {
  if (typeof window === 'undefined') return false;

  const hostname = window.location.hostname;
  const searchParams = new URLSearchParams(window.location.search);
  const subdomainParam = searchParams.get('subdomain');
  const storedSubdomain = localStorage.getItem('fhub_active_subdomain');

  // Ưu tiên kiểm tra query param trên URL để tiện kiểm thử cục bộ
  if (subdomainParam === 'ops' || subdomainParam === 'admin') return true;
  if (subdomainParam === 'main') return false;

  // Kiểm tra giá trị ghi đè trong localStorage
  if (storedSubdomain === 'ops' || storedSubdomain === 'admin') return true;

  // Kiểm tra hostname thực tế (ops.*, admin.*)
  if (hostname.startsWith('ops.') || hostname.startsWith('admin.')) return true;

  return false;
};

// Bí danh giữ tương thích ngược với tên hàm cũ
export const isAdminSubdomain = isOpsSubdomain;

// Lưu chế độ subdomain vào localStorage và điều hướng lại trang phù hợp
export const setSubdomainMode = (mode: 'ops' | 'admin' | 'main'): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('fhub_active_subdomain', mode);

  // Xóa tham số subdomain trên URL và điều hướng về trang gốc nếu đang ở /admin
  const url = new URL(window.location.href);
  url.searchParams.delete('subdomain');
  window.location.href = url.pathname === '/admin' || url.pathname.startsWith('/admin') ? '/' : url.toString();
};

