import { Platform } from 'react-native';
import { apiClient } from './client';
import { ApiResponse, User } from '../../types';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

// Dữ liệu phản hồi khi đăng nhập hoặc đăng ký thành công
export interface LoginResponseDto {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  requires2FA?: boolean;
  twoFactorToken?: string;
  user: {
    userId: number;
    email: string;
    studentCode?: string;
    roles?: string[];
    fullName?: string;
    displayName?: string;
    campusCode?: string;
    campusId?: number;
    majorCode?: string;
    avatarUrl?: string;
    karma?: number;
    status?: string;
  };
}

// Chuyển đổi dữ liệu người dùng từ API sang định dạng User chuẩn của ứng dụng
function mapLoginUser(raw: LoginResponseDto['user'], fallbackName?: string, fallbackStudentCode?: string): User {
  const roles = Array.isArray(raw.roles) && raw.roles.length > 0 ? raw.roles : ['STUDENT'];
  const primaryRole = roles[0] || 'STUDENT';
  return {
    id: String(raw.userId),
    userId: Number(raw.userId),
    email: raw.email,
    fullName: raw.fullName || raw.displayName || fallbackName || raw.email.split('@')[0],
    displayName: raw.displayName || raw.fullName,
    avatarUrl: raw.avatarUrl ? normalizeMediaUrl(raw.avatarUrl) : undefined,
    role: primaryRole,
    roles,
    campus: raw.campusCode || 'HL',
    campusId: raw.campusId,
    majorCode: raw.majorCode,
    studentId: raw.studentCode || fallbackStudentCode,
    karma: raw.karma ?? 0,
    status: raw.status || 'ACTIVE',
  };
}

// API dịch vụ xác thực tài khoản (đăng nhập, đăng ký, đăng xuất, khôi phục mật khẩu)
export const authApi = {
  // Đăng nhập bằng email và mật khẩu
  login: async (
    email: string,
    password: string
  ): Promise<{ token: string; refreshToken: string; user: User }> => {
    const res = await apiClient.post<ApiResponse<LoginResponseDto>>('/api/auth/login', {
      email: email.trim(),
      password,
      deviceFingerprint: `fhub-mobile-${Platform.OS}`,
      deviceName: Platform.OS === 'ios' ? 'iOS Device' : 'Android Device',
      deviceType: 'MOBILE',
      operatingSystem: Platform.OS === 'ios' ? 'iOS' : 'Android',
    });

    const data = res.data?.data ?? (res.data as unknown as LoginResponseDto);
    if (!data?.accessToken || !data?.user) {
      throw new Error('Phản hồi đăng nhập không hợp lệ từ máy chủ.');
    }

    return {
      token: data.accessToken,
      refreshToken: data.refreshToken || '',
      user: mapLoginUser(data.user),
    };
  },

  // Đăng nhập bằng Google ID Token
  googleLogin: async (
    idToken: string
  ): Promise<{ token: string; refreshToken: string; user: User }> => {
    const res = await apiClient.post<ApiResponse<LoginResponseDto>>('/api/auth/login/google', {
      idToken,
      deviceFingerprint: `fhub-mobile-google-${Platform.OS}`,
      deviceName: Platform.OS === 'ios' ? 'iOS Device' : 'Android Device',
      deviceType: 'MOBILE',
      operatingSystem: Platform.OS === 'ios' ? 'iOS' : 'Android',
    });

    const data = res.data?.data ?? (res.data as unknown as LoginResponseDto);
    if (!data?.accessToken || !data?.user) {
      throw new Error('Phản hồi đăng nhập Google không hợp lệ từ máy chủ.');
    }

    return {
      token: data.accessToken,
      refreshToken: data.refreshToken || '',
      user: mapLoginUser(data.user),
    };
  },

  // Gửi yêu cầu mã OTP xác thực email khi đăng ký
  requestRegisterOtp: async (email: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/register/request-otp', {
      email: email.trim(),
    });
    return res.data?.data ?? res.data;
  },

  // Hoàn tất đăng ký tài khoản sinh viên mới
  register: async (payload: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus?: string;
    otpCode?: string;
  }): Promise<{ token: string; refreshToken: string; user: User }> => {
    const res = await apiClient.post<ApiResponse<LoginResponseDto>>('/api/auth/register', {
      email: payload.email.trim(),
      password: payload.password,
      fullName: payload.fullName.trim(),
      studentCode: payload.studentCode?.trim() || undefined,
      campus: payload.campus || undefined,
      otpCode: payload.otpCode?.trim() || undefined,
      deviceFingerprint: `fhub-mobile-${Platform.OS}`,
      deviceName: Platform.OS === 'ios' ? 'iOS Device' : 'Android Device',
      deviceType: 'MOBILE',
      operatingSystem: Platform.OS === 'ios' ? 'iOS' : 'Android',
    });

    const data = res.data?.data ?? (res.data as unknown as LoginResponseDto);
    if (!data?.accessToken || !data?.user) {
      throw new Error('Phản hồi đăng ký không hợp lệ từ máy chủ.');
    }

    return {
      token: data.accessToken,
      refreshToken: data.refreshToken || '',
      user: mapLoginUser(data.user, payload.fullName, payload.studentCode),
    };
  },

  // Đăng xuất và thu hồi refresh token trên máy chủ
  logout: async (refreshToken?: string): Promise<void> => {
    await apiClient.post('/api/auth/logout', {
      refreshToken: refreshToken || undefined,
    });
  },

  // Gửi yêu cầu khôi phục mật khẩu qua email
  requestPasswordRecovery: async (email: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/password-recovery/request', {
      email: email.trim(),
    });
    return res.data?.data ?? res.data;
  },

  // Đặt lại mật khẩu mới bằng mã xác thực
  resetPassword: async (email: string, resetToken: string, newPassword: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/password-recovery/reset', {
      email: email.trim(),
      resetToken: resetToken.trim(),
      newPassword,
      confirmPassword: newPassword,
    });
    return res.data?.data ?? res.data;
  },
};
