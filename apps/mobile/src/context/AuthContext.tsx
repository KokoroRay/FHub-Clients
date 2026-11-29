import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { authApi } from '../services/api/authApi';
import { profileApi } from '../services/api/studentApi';
import { subscribeUnauthorized } from '../services/api/client';

// Kiểu dữ liệu và các phương thức xác thực cung cấp bởi AuthContext
export interface AuthContextType {
  currentUser: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  currentCampus: string;
  setCampus: (campusCode: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  googleLogin: (idToken: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus?: string;
    otpCode?: string;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider quản lý phiên đăng nhập, JWT token, hồ sơ người dùng và cơ sở FPTU hiện tại
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentCampus, setCurrentCampus] = useState<string>('ALL');

  // Xóa toàn bộ dữ liệu phiên đăng nhập cục bộ trong AsyncStorage và State
  const clearLocalSession = useCallback(async () => {
    await AsyncStorage.multiRemove(['fhub_token', 'fhub_refresh_token', 'fhub_user']);
    setToken(null);
    setCurrentUser(null);
  }, []);

  // Bổ sung thông tin hồ sơ chi tiết từ profile API và đồng bộ lại vào AsyncStorage
  const hydrateUserProfile = useCallback(async (baseUser: User) => {
    if (!baseUser.userId) return;
    try {
      const profile = await profileApi.getProfile(baseUser.userId);
      if (profile) {
        const merged: User = {
          ...baseUser,
          fullName: profile.displayName || profile.fullName || baseUser.fullName,
          displayName: profile.displayName || profile.fullName || baseUser.displayName,
          avatarUrl: profile.avatarUrl || baseUser.avatarUrl,
          coverUrl: profile.coverUrl || baseUser.coverUrl,
          bio: profile.bio ?? baseUser.bio,
          campus: profile.campusCode || baseUser.campus,
          campusId: profile.campusId ?? baseUser.campusId,
          majorCode: profile.majorCode || baseUser.majorCode,
          majorId: profile.majorId ?? baseUser.majorId,
          specializationCode: profile.specializationCode || baseUser.specializationCode,
          studentId: profile.studentCode || baseUser.studentId,
          karma: typeof profile.karma === 'number' ? profile.karma : baseUser.karma,
          links: profile.links ?? baseUser.links,
          mutedTags: profile.mutedTags ?? baseUser.mutedTags,
        };
        setCurrentUser(merged);
        await AsyncStorage.setItem('fhub_user', JSON.stringify(merged));
      }
    } catch {
      // Giữ nguyên thông tin user cơ bản nếu dịch vụ hồ sơ tạm thời lỗi
    }
  }, []);

  // Lắng nghe sự kiện 401 Unauthorized từ API client để tự động đăng xuất cục bộ
  useEffect(() => {
    const unsubscribe = subscribeUnauthorized(() => {
      setToken(null);
      setCurrentUser(null);
    });
    return unsubscribe;
  }, []);

  // Khôi phục phiên đăng nhập và cơ sở đã chọn từ AsyncStorage khi khởi động ứng dụng
  useEffect(() => {
    const loadSession = async () => {
      try {
        const [storedToken, storedUser, storedCampus] = await Promise.all([
          AsyncStorage.getItem('fhub_token'),
          AsyncStorage.getItem('fhub_user'),
          AsyncStorage.getItem('fhub_campus'),
        ]);

        if (storedCampus) {
          setCurrentCampus(storedCampus);
        }

        if (storedToken && storedUser) {
          const parsedUser: User = JSON.parse(storedUser);
          // Loại bỏ mock token cũ còn sót lại từ các bản build trước
          if (storedToken.startsWith('mock')) {
            await clearLocalSession();
          } else {
            setToken(storedToken);
            setCurrentUser(parsedUser);
            hydrateUserProfile(parsedUser);
          }
        }
      } catch (e) {
        console.warn('[AuthContext] Error restoring session:', e);
        await clearLocalSession();
      } finally {
        setIsLoading(false);
      }
    };

    loadSession();
  }, [clearLocalSession, hydrateUserProfile]);

  // Cập nhật cơ sở FPTU đang chọn và lưu vào AsyncStorage
  const setCampus = async (campusCode: string) => {
    setCurrentCampus(campusCode);
    await AsyncStorage.setItem('fhub_campus', campusCode).catch(() => {});
  };

  // Đăng nhập bằng email/mật khẩu và lưu token cùng thông tin người dùng
  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    if (res.user.campus && currentCampus === 'ALL') {
      setCurrentCampus(res.user.campus);
      await AsyncStorage.setItem('fhub_campus', res.user.campus).catch(() => {});
    }
    hydrateUserProfile(res.user);
  };

  // Đăng nhập bằng Google ID token và lưu phiên làm việc
  const googleLogin = async (idToken: string) => {
    const res = await authApi.googleLogin(idToken);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    if (res.user.campus && currentCampus === 'ALL') {
      setCurrentCampus(res.user.campus);
      await AsyncStorage.setItem('fhub_campus', res.user.campus).catch(() => {});
    }
    hydrateUserProfile(res.user);
  };

  // Đăng ký tài khoản mới và tự động khởi tạo phiên đăng nhập
  const register = async (payload: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus?: string;
    otpCode?: string;
  }) => {
    const res = await authApi.register(payload);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    hydrateUserProfile(res.user);
  };

  // Làm mới hồ sơ người dùng hiện tại từ máy chủ
  const refreshProfile = async () => {
    if (currentUser) {
      await hydrateUserProfile(currentUser);
    }
  };

  // Đăng xuất khỏi máy chủ, Google Sign-In và xóa phiên cục bộ
  const logout = async () => {
    try {
      const rt = await AsyncStorage.getItem('fhub_refresh_token');
      await authApi.logout(rt || undefined);
    } catch {
      // Luôn xóa phiên cục bộ kể cả khi gọi API đăng xuất thất bại
    } finally {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const gs = require('@react-native-google-signin/google-signin');
        await gs?.GoogleSignin?.signOut?.();
      } catch {
        // Bỏ qua khi chạy trên Expo Go hoặc người dùng không đăng nhập bằng Google
      }
      await clearLocalSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        token,
        isAuthenticated: Boolean(token && currentUser),
        isLoading,
        currentCampus,
        setCampus,
        login,
        googleLogin,
        register,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Hook truy cập AuthContext, báo lỗi nếu dùng ngoài AuthProvider
export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
