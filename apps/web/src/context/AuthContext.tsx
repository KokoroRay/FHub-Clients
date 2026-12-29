import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, CampusCode } from '../types';
import { authApi } from '../services/api/adminApi';
import { profileApi, studentReputationApi, manualVerificationStudentApi, resolvePrimaryRoleFromRoles } from '../services/api/studentApi';
import { resolveUserMajorName, resolveUserCampus } from '../utils/taxonomyUtils';
import { extractStudentIdFromEmail } from '../utils/fptEmailValidator';
import {
  isOperatorAccount,
  isOperatorSessionExpired,
  isTokenExpired,
  recordLoginSession,
  clearAllAuthTokens,
  triggerAutoLogout,
} from '../utils/tokenManager';

// Kiểu dữ liệu cung cấp bởi AuthContext (thông tin đăng nhập, cơ sở, vai trò và các hàm xác thực)
interface AuthContextType {
  currentUser: User | null;
  currentCampus: CampusCode;
  setCurrentCampus: (campus: CampusCode) => void;
  currentRole: UserRole;
  switchRole: (role: UserRole) => void;
  login: (user: User, token?: string, refreshToken?: string, rememberMe?: boolean) => void;
  logout: () => Promise<void>;
  updateUser: (fields: Partial<User>) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Khôi phục thông tin người dùng ban đầu từ localStorage/sessionStorage kèm kiểm tra hạn phiên
const getInitialUser = (): User | null => {
  // Kiểm tra phiên vận hành (operator) đã vượt quá thời hạn tối đa 24 giờ chưa
  if (isOperatorSessionExpired()) {
    clearAllAuthTokens();
    return null;
  }

  const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
  const storedUser = localStorage.getItem('fhub_user') || sessionStorage.getItem('fhub_user');
  if (token && storedUser) {
    // Nếu access token đã hết hạn và không có refresh token thì tự động dọn dẹp
    const refreshToken = localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');
    if (!refreshToken && isTokenExpired(token, 0)) {
      clearAllAuthTokens();
      return null;
    }
    try {
      return JSON.parse(storedUser);
    } catch {
      return null;
    }
  }
  return null;
};

// Provider quản lý trạng thái xác thực, đồng bộ đa tab, tự động làm mới JWT và tải hồ sơ người dùng
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(getInitialUser);
  const [currentCampus, setCurrentCampus] = useState<CampusCode>('ALL');

  // Đồng bộ trạng thái đăng nhập giữa các tab trình duyệt và lắng nghe sự kiện đăng xuất tự động
  useEffect(() => {
    const handleStorageChange = () => {
      const user = getInitialUser();
      setCurrentUser(user);
    };
    window.addEventListener('storage', handleStorageChange);

    // Lắng nghe sự kiện đăng xuất tập trung từ tokenManager
    const handleAutoLogout = () => {
      setCurrentUser(null);
    };
    window.addEventListener('fhub:auth:logout', handleAutoLogout);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('fhub:auth:logout', handleAutoLogout);
    };
  }, []);

  // Giám sát sức khỏe phiên đăng nhập định kỳ và chủ động làm mới token trước khi hết hạn
  useEffect(() => {
    if (!currentUser) return;

    const checkSessionHealth = async () => {
      // 1. Áp dụng giới hạn tối đa 24 giờ cho tài khoản vận hành (operator)
      if (isOperatorSessionExpired()) {
        triggerAutoLogout('OPERATOR_EXPIRED_1_DAY');
        return;
      }

      // 2. Kiểm tra sự tồn tại của token
      const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
      const refreshToken = localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');

      if (!token && !refreshToken) {
        triggerAutoLogout('TOKEN_EXPIRED');
        return;
      }

      // 3. Nếu access token sắp hết hạn trong vòng 2 phút và có refresh token, chủ động gọi API làm mới
      if (token && refreshToken && isTokenExpired(token, 120)) {
        try {
          const res = await authApi.refreshToken(refreshToken);
          if (res.accessToken) {
            const storage = localStorage.getItem('fhub_token') ? localStorage : sessionStorage;
            storage.setItem('fhub_token', res.accessToken);
            if (res.refreshToken) {
              storage.setItem('fhub_refresh_token', res.refreshToken);
            }
          }
        } catch (err: any) {
          console.warn('Background proactive token refresh failed:', err);
          if (err?.response?.status === 401 || isTokenExpired(token, 0)) {
            triggerAutoLogout('TOKEN_EXPIRED');
          }
        }
      }
    };

    // Kiểm tra định kỳ mỗi 30 giây
    const intervalId = setInterval(checkSessionHealth, 30000);

    // Kiểm tra ngay khi người dùng quay lại tab trình duyệt
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSessionHealth();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser]);

  const currentRole: UserRole = currentUser?.role || 'Guest';

  // Đăng xuất: thu hồi refresh token ở backend và xóa sạch dữ liệu phiên cục bộ
  const logout = async () => {
    const refreshToken = localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');
    try {
      if (refreshToken) {
        await authApi.logout(undefined, refreshToken);
      }
    } catch (err) {
      console.warn('Backend session revocation on logout failed or offline:', err);
    } finally {
      clearAllAuthTokens();
      setCurrentUser(null);
    }
  };

  const switchRole = (role: UserRole) => {
    if (role === 'Guest') {
      logout();
      return;
    }

    if (!currentUser) return;

    const updatedUser: User = {
      ...currentUser,
      role,
    };
    setCurrentUser(updatedUser);
    if (localStorage.getItem('fhub_user')) {
      localStorage.setItem('fhub_user', JSON.stringify(updatedUser));
    } else {
      sessionStorage.setItem('fhub_user', JSON.stringify(updatedUser));
    }
  };

  // Lưu thông tin đăng nhập và token vào storage phù hợp (localStorage cho sinh viên, dọn dẹp storage đối lập)
  const login = (user: User, token?: string, refreshToken?: string, rememberMe: boolean = true) => {
    // Với sinh viên thông thường, luôn lưu vào localStorage để duy trì phiên lâu dài
    const isOp = isOperatorAccount(user, token);
    const effectiveRememberMe = !isOp || rememberMe;

    const targetStorage = effectiveRememberMe ? localStorage : sessionStorage;
    const oppositeStorage = effectiveRememberMe ? sessionStorage : localStorage;

    // Xóa dữ liệu ở storage còn lại để tránh xung đột phiên
    localStorage.removeItem('fhub_chat_suggestions_dismissed');
    sessionStorage.removeItem('fhub_chat_suggestions_dismissed');
    oppositeStorage.removeItem('fhub_token');
    oppositeStorage.removeItem('fhub_refresh_token');
    oppositeStorage.removeItem('fhub_user');

    if (token) {
      targetStorage.setItem('fhub_token', token);
    }
    if (refreshToken) {
      targetStorage.setItem('fhub_refresh_token', refreshToken);
    }
    targetStorage.setItem('fhub_user', JSON.stringify(user));

    // Ghi nhận thời điểm đăng nhập và cờ bảo mật operator
    recordLoginSession(user, token, effectiveRememberMe);

    setCurrentUser(user);
    setCurrentCampus('ALL');
  };

  // Cập nhật một phần thông tin hồ sơ người dùng trong State và storage (dùng functional updater tránh ghi đè lẫn nhau khi nhiều API chạy song song)
  const updateUser = (fields: Partial<User>) => {
    setCurrentUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...fields };
      if (localStorage.getItem('fhub_user')) {
        localStorage.setItem('fhub_user', JSON.stringify(updated));
      }
      if (sessionStorage.getItem('fhub_user')) {
        sessionStorage.setItem('fhub_user', JSON.stringify(updated));
      }
      return updated;
    });
  };

  // Tự động đồng bộ hồ sơ mới nhất (ảnh đại diện, họ tên, cơ sở, ngành, điểm uy tín) từ backend khi đã đăng nhập
  useEffect(() => {
    if (!currentUser?.id) return;
    const cleanId = String(currentUser.id).replace(/\D/g, '');
    if (!cleanId) return;

    // Giải mã JWT trước để phân biệt tài khoản Staff (staff_id) và Student/Alumni (user_id)
    const activeToken = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token') || '';
    const jwtPayload = (() => {
      try {
        const part = activeToken.split('.')[1];
        return part ? JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) : null;
      } catch {
        return null;
      }
    })();
    const jwtRawRoles = jwtPayload?.role;
    const jwtRoles: string[] = Array.isArray(jwtRawRoles)
      ? jwtRawRoles.map((r: any) => String(r))
      : jwtRawRoles
      ? [String(jwtRawRoles)]
      : [];
    const jwtEmail = String(jwtPayload?.email || currentUser.email || '').trim().toLowerCase();
    const isStaffAccount =
      String(jwtPayload?.is_staff || '').toLowerCase() === 'true' ||
      Boolean(jwtPayload?.staff_id);

    // Tài khoản Staff (Admin / CommunityModerator / SchoolRepresentative) có ID riêng trong bảng Staff,
    // KHÔNG được dùng staff_id gọi sang /api/profiles/{id} hay /api/users/{id}/public-badge (vốn là bảng Users -> dễ trùng ID với Admin!).
    if (isStaffAccount) {
      if (jwtRoles.length > 0) {
        const staffRole = resolvePrimaryRoleFromRoles(jwtRoles, undefined, jwtPayload?.staff_code, jwtEmail);
        const staffUpdates: Partial<User> & { roles?: string[] } = {};
        if (staffRole !== currentUser.role) {
          staffUpdates.role = staffRole;
        }
        const prevRoles = Array.isArray((currentUser as any).roles) ? (currentUser as any).roles : [];
        if (JSON.stringify(prevRoles) !== JSON.stringify(jwtRoles)) {
          staffUpdates.roles = [...jwtRoles];
        }
        // Tự chữa tên hiển thị nếu trước đó bị dính nhầm "admin" từ UserId trùng
        if (
          staffRole !== 'Admin' &&
          (!currentUser.fullName || currentUser.fullName.trim().toLowerCase() === 'admin')
        ) {
          staffUpdates.fullName =
            staffRole === 'Community Moderator'
              ? 'Community Moderator'
              : staffRole === 'School Representative'
                ? 'School Representative'
                : (jwtEmail.split('@')[0] || staffRole);
          staffUpdates.avatarUrl = '';
        }
        if (jwtPayload?.staff_code && currentUser.studentId !== String(jwtPayload.staff_code)) {
          staffUpdates.studentId = String(jwtPayload.staff_code);
        }
        if (Object.keys(staffUpdates).length > 0) {
          updateUser(staffUpdates);
        }
      }
      return;
    }

    profileApi.getProfile(cleanId)
      .then((profile: any) => {
        if (!profile) return;
        const avatar = profile.avatarUrl || profile.avatar_url || profile.avatar || '';
        const fullName = profile.displayName || profile.fullName || profile.full_name || '';
        const campus = resolveUserCampus(profile);

        const updates: Partial<User> = {};
        if (avatar && avatar !== currentUser.avatarUrl) updates.avatarUrl = avatar;
        if (fullName && fullName !== currentUser.fullName) updates.fullName = fullName;
        if (campus && campus !== currentUser.campus) updates.campus = campus as any;
        const resolvedMajor = resolveUserMajorName(profile);
        if (resolvedMajor && resolvedMajor !== currentUser.major) updates.major = resolvedMajor;
        const studentCode = profile.studentCode || (profile as any)?.studentId || extractStudentIdFromEmail(profile.email || currentUser.email);
        if (studentCode && studentCode !== currentUser.studentId) updates.studentId = studentCode;

        if (Object.keys(updates).length > 0) {
          updateUser(updates);
        }
      })
      .catch(() => {});

    studentReputationApi.getAccount(cleanId)
      .then((acc: any) => {
        if (!acc) return;
        const karma = acc.reputation_score ?? acc.reputationScore ?? acc.ReputationScore;
        if (typeof karma === 'number' && karma !== currentUser.karma) {
          updateUser({ karma });
        }
      })
      .catch(() => {});

    // Đồng bộ vai trò mới nhất từ Identity Service + JWT + kết quả duyệt KYC (chỉ áp dụng cho Student / Alumni)
    const jwtStudentCode = String(jwtPayload?.student_code || currentUser.studentId || '').trim();

    Promise.allSettled([
      profileApi.getUserRoleInfo(cleanId, true),
      manualVerificationStudentApi.getByUserId(Number(cleanId)),
    ])
      .then(async ([roleRes, verifRes]) => {
        const roleInfo = roleRes.status === 'fulfilled' ? roleRes.value : null;
        const verif = verifRes.status === 'fulfilled' ? verifRes.value : null;

        const isApprovedAlumniKyc =
          verif &&
          String(verif.status || '').toUpperCase() === 'APPROVED' &&
          ['PROFESSIONAL', 'ALUMNI'].includes(String(verif.verificationType || '').toUpperCase());

        const isApprovedStudentKyc =
          verif &&
          String(verif.status || '').toUpperCase() === 'APPROVED' &&
          String(verif.verificationType || '').toUpperCase() === 'STUDENT_ID';

        const remoteEmail = String(roleInfo?.email || '').trim().toLowerCase();
        const emailMatches = !jwtEmail || !remoteEmail || jwtEmail === remoteEmail;

        let resolvedRole: UserRole = currentUser.role;
        let resolvedRoles: string[] = Array.isArray((currentUser as any).roles) ? (currentUser as any).roles : [];
        let resolvedStudentCode: string | undefined;
        let resolvedAcademicStatus: string | undefined =
          roleInfo?.academicStatus || (jwtPayload?.academic_status ? String(jwtPayload.academic_status) : currentUser.academicStatus);
        let resolvedIsExternal: boolean =
          roleInfo?.isExternal !== undefined
            ? roleInfo.isExternal
            : String(jwtPayload?.is_external || '').toLowerCase() === 'true' ||
              String(resolvedAcademicStatus || '').toUpperCase() === 'EXTERNAL' ||
              Boolean(currentUser.isExternal);

        if (roleInfo && emailMatches) {
          resolvedRole = roleInfo.role;
          resolvedRoles = Array.isArray(roleInfo.roles) ? [...roleInfo.roles] : [];
          if (roleInfo.studentCode && !/^(ADM|MOD|SCH|STF)\d+/i.test(roleInfo.studentCode)) {
            resolvedStudentCode = roleInfo.studentCode;
          }
        } else if (jwtRoles.length > 0) {
          // Tự phục hồi role chuẩn từ JWT khi /api/users/{id} bị lệch email hoặc không khả dụng
          resolvedRole = resolvePrimaryRoleFromRoles(jwtRoles, undefined, jwtStudentCode, jwtEmail);
          resolvedRoles = [...jwtRoles];
        }

        // Nếu hồ sơ KYC Sinh viên trường đã được duyệt -> gỡ trạng thái ngoài hệ thống
        if (isApprovedStudentKyc && resolvedIsExternal) {
          resolvedIsExternal = false;
          resolvedAcademicStatus = 'STUDYING';
          if (verif?.studentCode && !resolvedStudentCode) {
            resolvedStudentCode = verif.studentCode;
          }
        }

        // Nếu hồ sơ KYC Cựu sinh viên (Alumni) đã được duyệt -> đảm bảo vai trò Alumni được kích hoạt
        if (isApprovedAlumniKyc) {
          resolvedIsExternal = false;
          resolvedAcademicStatus = 'ALUMNI';
          if (!resolvedRoles.some((r) => String(r).toLowerCase() === 'alumni')) {
            resolvedRoles = [...resolvedRoles, 'Alumni'];
          }
          if (resolvedRole === 'Student') {
            resolvedRole = 'Alumni';
          }
        }

        const roleUpdates: Partial<User> & { roles?: string[] } = {};
        if (resolvedRole && resolvedRole !== currentUser.role) {
          roleUpdates.role = resolvedRole;
        }
        if (resolvedAcademicStatus && resolvedAcademicStatus !== currentUser.academicStatus) {
          roleUpdates.academicStatus = resolvedAcademicStatus;
        }
        if (resolvedIsExternal !== Boolean(currentUser.isExternal)) {
          roleUpdates.isExternal = resolvedIsExternal;
        }
        if (resolvedRoles.length > 0) {
          const prevRoles = Array.isArray((currentUser as any).roles) ? (currentUser as any).roles : [];
          if (JSON.stringify(prevRoles) !== JSON.stringify(resolvedRoles)) {
            roleUpdates.roles = resolvedRoles;
          }
        }
        if (resolvedStudentCode && resolvedStudentCode !== currentUser.studentId) {
          roleUpdates.studentId = resolvedStudentCode;
        }

        if (Object.keys(roleUpdates).length > 0) {
          updateUser(roleUpdates);
          // Nếu vai trò hoặc trạng thái ngoài hệ thống vừa thay đổi, chủ động làm mới JWT để backend nhận ngay claim mới
          if (roleUpdates.role || roleUpdates.isExternal !== undefined) {
            const refreshToken = localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token');
            if (refreshToken) {
              try {
                const refreshed = await authApi.refreshToken(refreshToken);
                if (refreshed?.accessToken) {
                  const storage = localStorage.getItem('fhub_token') ? localStorage : sessionStorage;
                  storage.setItem('fhub_token', refreshed.accessToken);
                  if (refreshed.refreshToken) {
                    storage.setItem('fhub_refresh_token', refreshed.refreshToken);
                  }
                }
              } catch {
                // Bỏ qua nếu refresh token không còn hợp lệ
              }
            }
          }
        }
      })
      .catch(() => {});
  }, [currentUser?.id]);

  const isAuthenticated = !!(currentUser && (localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token')));

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentCampus,
        setCurrentCampus,
        currentRole,
        switchRole,
        login,
        logout,
        updateUser,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Hook truy cập trạng thái và hành động xác thực từ AuthContext
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
