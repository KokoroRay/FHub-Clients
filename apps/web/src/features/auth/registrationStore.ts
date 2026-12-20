// Bộ nhớ tạm thời trên RAM cho luồng đăng ký tài khoản
// Chỉ giữ thông tin nhạy cảm (mật khẩu) trong JavaScript RAM, không lưu vào Web Storage hay history state
// Tự động hết hạn sau 15 phút hoặc xóa ngay khi hoàn tất / hủy đăng ký

// Thông tin đăng ký đang chờ xác thực OTP
export interface PendingRegistration {
  fullName: string;
  email: string;
  password?: string;
  studentCode?: string;
  campus?: string;
  timestamp: number;
}

let ephemeralRegistration: PendingRegistration | null = null;

// Lưu thông tin đăng ký tạm thời kèm mốc thời gian hiện tại
export const setPendingRegistration = (
  data: Omit<PendingRegistration, 'timestamp'>
): void => {
  ephemeralRegistration = {
    ...data,
    timestamp: Date.now(),
  };
};

// Lấy thông tin đăng ký tạm thời nếu chưa quá hạn 15 phút
export const getPendingRegistration = (): PendingRegistration | null => {
  if (!ephemeralRegistration) return null;
  // Tự động hủy dữ liệu đăng ký đang chờ nếu quá 15 phút
  if (Date.now() - ephemeralRegistration.timestamp > 15 * 60 * 1000) {
    ephemeralRegistration = null;
    return null;
  }
  return ephemeralRegistration;
};

// Xóa sạch thông tin đăng ký tạm thời khỏi bộ nhớ
export const clearPendingRegistration = (): void => {
  ephemeralRegistration = null;
};
