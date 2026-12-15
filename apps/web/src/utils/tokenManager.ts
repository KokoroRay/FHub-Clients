/*
 * LUỒNG TIỆN ÍCH JWT TOKEN - PHÍA CLIENT (`tokenManager.ts`, TỪ TRÊN XUỐNG DƯỚI):
 * 1. `parseJwtPayload`: giải mã phần payload Base64Url của JWT ngay tại Client (chỉ để đọc `exp`, `role`, `is_staff`, không verify chữ ký).
 * 2. `isTokenExpired`: kiểm tra claim `exp` xem Access Token đã hết hạn hoặc sắp hết hạn chưa.
 * 3. `isOperatorAccount` & `isOperatorSessionExpired`: nhận diện tài khoản vận hành (Admin/Staff/Moderator) và ép giới hạn phiên tối đa 24 giờ (`OPERATOR_MAX_SESSION_MS`).
 * 4. `clearAllAuthTokens` & `triggerAutoLogout`: xóa sạch token khỏi cả `localStorage` & `sessionStorage` khi hết hạn hoặc lỗi xác thực.
 */

// Trình quản lý JWT token và thời hạn phiên đăng nhập thống nhất cho FHub:
// - Tự động đăng xuất khi access/refresh token hết hạn.
// - Phiên đăng nhập của tài khoản vận hành/quản trị (Operator/Staff/Admin) bị giới hạn tối đa 24 giờ.

// Thời hạn tối đa của phiên đăng nhập vận hành: đúng 1 ngày (24 giờ)
export const OPERATOR_MAX_SESSION_MS = 24 * 60 * 60 * 1000;

// Lý do kích hoạt đăng xuất
export type LogoutReason = 'TOKEN_EXPIRED' | 'OPERATOR_EXPIRED_1_DAY' | 'UNAUTHORIZED' | 'MANUAL';

// Giải mã an toàn phần payload của JWT mà không cần thư viện ngoài
export function parseJwtPayload(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

// Kiểm tra người dùng hoặc token hiện tại có thuộc nhóm tài khoản vận hành / quản trị hay không
export function isOperatorAccount(user?: any, token?: string): boolean {
  // 1. Kiểm tra ngữ cảnh subdomain (ops.* hoặc admin.*)
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname.toLowerCase();
    if (host.startsWith('ops.') || host.startsWith('admin.')) {
      return true;
    }
  }

  // 2. Kiểm tra vai trò và cờ nhân sự trên đối tượng user
  if (user) {
    const role = String(user.role || '').toLowerCase();
    if (
      role.includes('admin') ||
      role.includes('staff') ||
      role.includes('moderator') ||
      role.includes('representative')
    ) {
      return true;
    }
    if (user.isStaff === true || user.is_staff === true || user.is_staff === 'true') {
      return true;
    }
  }

  // 3. Kiểm tra claims trong JWT payload đang hoạt động
  const activeToken =
    token ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token')
      : null);

  if (activeToken) {
    const payload = parseJwtPayload(activeToken);
    if (payload) {
      const pRole = String(payload.role || '').toLowerCase();
      if (
        pRole.includes('admin') ||
        pRole.includes('staff') ||
        pRole.includes('moderator') ||
        pRole.includes('representative')
      ) {
        return true;
      }
      if (payload.is_staff === true || payload.is_staff === 'true' || payload.staff_id != null) {
        return true;
      }
    }
  }

  // 4. Kiểm tra cờ operator đã lưu trong bộ nhớ trình duyệt
  if (typeof window !== 'undefined') {
    if (
      localStorage.getItem('fhub_is_operator') === 'true' ||
      sessionStorage.getItem('fhub_is_operator') === 'true'
    ) {
      return true;
    }
  }

  return false;
}

// Kiểm tra phiên đăng nhập của tài khoản vận hành đã vượt quá giới hạn 24 giờ hay chưa
export function isOperatorSessionExpired(): boolean {
  if (typeof window === 'undefined') return false;

  const isOp =
    localStorage.getItem('fhub_is_operator') === 'true' ||
    sessionStorage.getItem('fhub_is_operator') === 'true' ||
    isOperatorAccount();

  if (!isOp) return false;

  const rawLoginAt =
    localStorage.getItem('fhub_login_at') || sessionStorage.getItem('fhub_login_at');

  if (!rawLoginAt) return false;

  const loginAt = Number(rawLoginAt);
  if (isNaN(loginAt) || loginAt <= 0) return false;

  return Date.now() - loginAt >= OPERATOR_MAX_SESSION_MS;
}

// Kiểm tra JWT token đã hết hạn hoặc sắp hết hạn trong khoảng skewSeconds giây hay chưa
export function isTokenExpired(token: string, skewSeconds: number = 0): boolean {
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return true;

  const expirationMs = payload.exp * 1000;
  return Date.now() + skewSeconds * 1000 >= expirationMs;
}

// Ghi nhận thời điểm đăng nhập mới và cờ bảo mật operator vào storage tương ứng
export function recordLoginSession(user: any, token?: string, rememberMe: boolean = true): void {
  if (typeof window === 'undefined') return;

  const targetStorage = rememberMe ? localStorage : sessionStorage;
  const oppositeStorage = rememberMe ? sessionStorage : localStorage;

  const nowMs = Date.now().toString();
  const isOp = isOperatorAccount(user, token);

  targetStorage.setItem('fhub_login_at', nowMs);
  oppositeStorage.removeItem('fhub_login_at');

  if (isOp) {
    targetStorage.setItem('fhub_is_operator', 'true');
    oppositeStorage.removeItem('fhub_is_operator');
  } else {
    localStorage.removeItem('fhub_is_operator');
    sessionStorage.removeItem('fhub_is_operator');
  }
}

// Xóa toàn bộ token xác thực, dấu thời gian phiên và dữ liệu người dùng khỏi trình duyệt
export function clearAllAuthTokens(): void {
  if (typeof window === 'undefined') return;

  const keys = [
    'fhub_token',
    'fhub_refresh_token',
    'fhub_user',
    'fhub_login_at',
    'fhub_is_operator',
    'fhub_chat_suggestions_dismissed',
  ];

  keys.forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

// Kích hoạt đăng xuất tự động tập trung: xóa token, phát sự kiện đồng bộ state và điều hướng về trang đăng nhập
export function triggerAutoLogout(reason: LogoutReason = 'TOKEN_EXPIRED'): void {
  if (typeof window === 'undefined') return;

  const wasOperator =
    localStorage.getItem('fhub_is_operator') === 'true' ||
    sessionStorage.getItem('fhub_is_operator') === 'true' ||
    isOperatorAccount();

  clearAllAuthTokens();

  // Thông báo cho các listener đang hoạt động (AuthContext, RealtimeContext...)
  try {
    window.dispatchEvent(new CustomEvent('fhub:auth:logout', { detail: { reason } }));
  } catch (e) {
    console.warn('Failed to dispatch fhub:auth:logout event:', e);
  }

  // Điều hướng về màn hình đăng nhập tương ứng với subdomain hiện tại
  const currentPath = window.location.pathname;
  const isSubdomain =
    window.location.hostname.startsWith('ops.') || window.location.hostname.startsWith('admin.');

  const reasonParam = reason === 'OPERATOR_EXPIRED_1_DAY' ? 'operator_expired' : 'session_expired';

  if (isSubdomain) {
    if (!currentPath.includes('/login')) {
      const redirectParam = encodeURIComponent(currentPath + window.location.search);
      window.location.href = `/login?reason=${reasonParam}&redirect=${redirectParam}`;
    }
  } else {
    // Cổng cộng đồng chính: luôn điều hướng về /landing (không chuyển sang /admin/login)
    if (currentPath !== '/landing' && !currentPath.includes('/login')) {
      window.location.href = `/landing?reason=${reasonParam}`;
    }
  }
}
