export const TELEMETRY_BUILD_TAG = 'telemetry_20261106_v3';
// Telemetry cache-bust: 2026-11-06-v2
﻿import { apiClient } from './client';
import {
  AdminUser,
  DetailedCampus,
  DetailedMajor,
  DetailedCourseNode,
  ReputationRule,
  DetailedBadge,
  DetailedAuditLog,
  AISensitivityConfig
} from '../../types';

// Định dạng phân trang và wrapper phản hồi API dùng chung
export interface ApiResponse<T> {
  success?: boolean;
  data: T;
  message?: string;
  statusCode?: number;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages?: number;
}

// ---------------------------------------------------------------------------
// 1. API xác thực và định danh quản trị (Auth & Identity)
// ---------------------------------------------------------------------------
export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  requiresTwoFactor?: boolean;
  twoFactorToken?: string;
  user: {
    userId: number;
    email: string;
    studentCode?: string;
    roles: string[];
    isTwoFactorEnabled?: boolean;
    fullName?: string;
    campusCode?: string;
    avatarUrl?: string;
    academicStatus?: string;
    isExternal?: boolean;
  };
}

// Các phương thức gọi API xác thực, 2FA, phân quyền và khôi phục mật khẩu
export const authApi = {
  login: async (email: string, password: string, deviceFingerprint?: string): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/api/auth/login', {
      email,
      password,
      deviceFingerprint: deviceFingerprint || 'admin-web-console',
      deviceName: navigator.userAgent.includes('Windows') ? 'Windows PC' : 'Mac Workstation',
      deviceType: 'DESKTOP',
      browser: 'Chrome / Edge',
      operatingSystem: 'Windows 11'
    });
    return res.data.data;
  },

  register: async (payload: {
    email: string;
    password: string;
    fullName: string;
    studentCode?: string;
    campus?: string;
    otpCode?: string;
  }): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/api/auth/register', {
      ...payload,
      deviceFingerprint: 'fhub-web-register',
      deviceName: navigator.userAgent.includes('Windows') ? 'Windows PC' : 'Mac Workstation',
      deviceType: 'DESKTOP',
      browser: 'Chrome / Edge',
      operatingSystem: 'Windows 11'
    });
    return res.data.data;
  },

  requestRegisterOtp: async (email: string) => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/register/request-otp', { email });
    return res.data.data;
  },

  googleLogin: async (idToken: string): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/api/auth/login/google', {
      idToken,
      deviceFingerprint: 'fhub-web-google',
      deviceName: navigator.userAgent.includes('Windows') ? 'Windows PC' : 'Mac Workstation',
      deviceType: 'DESKTOP'
    });
    return res.data.data;
  },

  verify2FA: async (twoFactorToken: string, code: string): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/api/auth/2fa/verify', {
      twoFactorToken,
      code,
      trustDevice: true
    });
    return res.data.data;
  },

  refreshToken: async (refreshToken: string): Promise<LoginResponse> => {
    const res = await apiClient.post<ApiResponse<LoginResponse>>('/api/auth/refresh', {
      refreshToken
    });
    return res.data.data;
  },

  logout: async (sessionId?: number, refreshToken?: string, logoutAllDevices?: boolean): Promise<void> => {
    const rt = refreshToken || localStorage.getItem('fhub_refresh_token') || sessionStorage.getItem('fhub_refresh_token') || undefined;
    await apiClient.post('/api/auth/logout', { sessionId, refreshToken: rt, logoutAllDevices });
  },

  getSessions: async (userId?: number) => {
    const res = await apiClient.get<ApiResponse<PagedResult<any>>>(`/api/auth/sessions${userId ? `?userId=${userId}` : ''}`);
    return res.data.data;
  },

  getUserRoles: async (userId: number | string) => {
    const res = await apiClient.get<ApiResponse<{ userId: number; effectiveRoles: string[] }>>(`/api/users/${userId}/roles`);
    return res.data.data;
  },

  assignRole: async (userId: number | string, roleCode: string) => {
    const res = await apiClient.post<ApiResponse<any>>(`/api/users/${userId}/roles`, { roleCode });
    return res.data.data;
  },

  revokeRole: async (userId: number | string, roleCode: string) => {
    const res = await apiClient.delete<ApiResponse<any>>(`/api/users/${userId}/roles/${roleCode}`);
    return res.data.data;
  },

  requestPasswordRecovery: async (email: string) => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/password-recovery/request', { email });
    return res.data.data;
  },

  resetPassword: async (email: string, resetToken: string, newPassword: string) => {
    const res = await apiClient.post<ApiResponse<any>>('/api/auth/password-recovery/reset', {
      email,
      resetToken,
      newPassword,
      confirmPassword: newPassword
    });
    return res.data.data;
  }
};

// ---------------------------------------------------------------------------
// 2. API tổng hợp số liệu bảng điều khiển (Dashboard Aggregator)
// ---------------------------------------------------------------------------
export interface AdminDashboardStats {
  topStats: {
    totalUsers: number;
    usersDelta: string;
    supportTickets: number;
    ticketsQueueNote: string;
    urgentTicketsCount: number;
    courseNodes: number;
    activeCampuses: number;
    systemAlerts: number;
  };
  userActivity: {
    activeUsers: number;
    activeUsersDelta: string;
    newSignups: number;
    newSignupsDelta: string;
    discussionsDailyAvg: number;
    timeframe: string;
  };
  ticketsQueue: {
    openCount: number;
    inProgressCount: number;
    waitingCount: number;
    resolvedCount: number;
    recentTickets: Array<{
      ticketId: number;
      title: string;
      priority: string;
      campus: string;
      timeAgo: string;
    }>;
  };
  academicOverview: {
    campusesCount: number;
    majorsCount: number;
    courseNodesCount: number;
    materialsCount: number;
    discussionsCount: number;
    workflowsCount: number;
  };
  recentAuditLogs: Array<{
    auditLogId: number;
    timestamp: string;
    performedBy: string;
    action: string;
    target: string;
  }>;
  systemStatus: {
    databaseUptime: string;
    apiClusterLatency: string;
    searchServiceStatus: string;
    cdnDeliveryUptime: string;
    isHealthy: boolean;
  };
  campusDistribution: Array<{
    campusCode: string;
    campusName: string;
    studentsCount: number;
    percentage: number;
  }>;
  pendingTasks: Array<{
    title: string;
    description: string;
    actionLabel: string;
    targetUrl: string;
  }>;
}

// API lấy thống kê tổng quan cho Admin Dashboard
export const dashboardApi = {
  getStats: async (timeframe: string = 'Today'): Promise<AdminDashboardStats> => {
    const res = await apiClient.get<ApiResponse<AdminDashboardStats>>(`/api/dashboard/stats?timeframe=${encodeURIComponent(timeframe)}`);
    return res.data.data;
  }
};

export interface AccountStatusHistoryDto {
  statusHistoryId: number;
  oldStatus?: string;
  newStatus: string;
  reason?: string;
  changeSource: string;
  changedAt: string;
}

export interface AdminUserDto {
  userId: number;
  email: string;
  fullName: string;
  avatarUrl?: string;
  studentCode?: string;
  role: string;
  roles: string[];
  campus: string;
  major: string;
  accountStatus: string;
  verificationStatus: string;
  isActive: boolean;
  karma: number;
  createdAt: string;
  lastLoginAt?: string;
  // Thông tin siêu dữ liệu bảo mật và chi tiết tài khoản
  emailVerifiedAt?: string;
  verificationMethod?: string;
  verifiedAt?: string;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: string;
  failedLoginCount?: number;
  lockedUntil?: string;
  passwordChangedAt?: string;
  deletedAt?: string;
  updatedAt?: string;
  statusHistory?: AccountStatusHistoryDto[];
}

// API quản lý tài khoản người dùng, phân quyền và xác minh thủ công
export const userManagementApi = {
  getAccounts: async (params?: { search?: string; role?: string; campus?: string; status?: string; governanceRole?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    const role = params?.role || params?.governanceRole;
    if (role && role !== 'ALL') query.set('role', role);
    if (params?.campus && params.campus !== 'ALL') query.set('campus', params.campus);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<ApiResponse<PagedResult<AdminUserDto>>>(`/api/users?${query.toString()}`);
    return res.data.data;
  },

  createUser: async (payload: { email: string; fullName?: string; studentId?: string; role?: string; campus?: string; major?: string; password?: string }) => {
    const res = await apiClient.post<ApiResponse<any>>('/api/users', payload);
    return res.data.data;
  },

  getAccountById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<AdminUserDto>>(`/api/users/${id}`);
    return res.data.data;
  },

  updateAccountStatus: async (id: number | string, payload: { newStatus: 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING' | 'PENDING_VERIFICATION' | 'DELETED'; reason?: string }) => {
    const res = await apiClient.patch<ApiResponse<AdminUserDto>>(`/api/users/${id}/status`, {
      newStatus: payload.newStatus === 'PENDING_VERIFICATION' ? 'PENDING' : payload.newStatus,
      reason: payload.reason && payload.reason.trim().length >= 5
        ? payload.reason.trim()
        : `Status updated to ${payload.newStatus} by Administrator`
    });
    return res.data.data;
  },

  deleteAccount: async (id: number | string, reason: string = 'Account deleted by Administrator') => {
    const res = await apiClient.delete<ApiResponse<any>>(`/api/users/${id}`, {
      data: { reason: reason && reason.trim().length >= 5 ? reason.trim() : 'Account deleted by Administrator' }
    });
    return res.data.data;
  },

  assignRole: async (id: number | string, roleCode: string, studentCode?: string) => {
    const res = await apiClient.post<ApiResponse<any>>(`/api/users/${id}/roles`, {
      roleCode,
      ...(studentCode ? { studentCode } : {}),
    });
    return res.data.data;
  },

  revokeRole: async (id: number | string, roleCode: string) => {
    const res = await apiClient.delete<ApiResponse<any>>(`/api/users/${id}/roles/${roleCode}`);
    return res.data.data;
  },

  applyAction: async (id: number | string, payload: { actionType: 'SUSPEND' | 'MUTE' | 'WARN'; reason: string; expiresAt?: string }) => {
    try {
      if (payload.actionType === 'SUSPEND' || payload.actionType === 'MUTE') {
        await apiClient.patch(`/api/users/${id}/status`, {
          newStatus: payload.actionType === 'SUSPEND' ? 'SUSPENDED' : 'MUTED',
          reason: payload.reason
        });
      }
    } catch (e) {
      console.warn('Identity status update fallback to governance:', e);
    }
    const res = await apiClient.post<ApiResponse<any>>(`/api/governance-accounts/${id}/actions`, payload);
    return res.data?.data ?? res.data;
  },

  updateRole: async (id: number | string, governanceRole: string) => {
    try {
      await apiClient.post(`/api/users/${id}/roles`, { roleCode: governanceRole });
    } catch (e) {
      console.warn('Identity role update fallback to governance:', e);
    }
    const res = await apiClient.put<ApiResponse<any>>(`/api/governance-accounts/${id}/role`, { governanceRole });
    return res.data?.data ?? res.data;
  },

  wipeAccount: async (id: number | string, reason: string = 'Wipe Data by Administrator') => {
    try {
      await apiClient.delete(`/api/users/${id}`, { data: { reason } });
    } catch (e) {
      console.warn('Identity delete fallback to governance wipe:', e);
    }
    const res = await apiClient.delete<ApiResponse<any>>(`/api/governance-accounts/${id}/wipe`, {
      data: { reason }
    });
    return res.data?.data ?? res.data;
  },

  processVerification: async (id: number | string, payload: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string }) => {
    const res = await apiClient.put<ApiResponse<any>>(`/api/manual-verifications/${id}/process`, payload);
    return res.data?.data ?? res.data;
  },

  getVerificationByUserId: async (userId: number | string) => {
    const res = await apiClient.get<ApiResponse<any>>(`/api/manual-verifications/user/${userId}`);
    return res.data?.data ?? null;
  },

  getVerificationsList: async (status?: string, pageNumber: number = 1, pageSize: number = 50) => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.set('status', status);
    params.set('pageNumber', String(pageNumber));
    params.set('pageSize', String(pageSize));
    const res = await apiClient.get<ApiResponse<any[]>>(`/api/manual-verifications?${params.toString()}`);
    return res.data?.data ?? [];
  }
};

// ---------------------------------------------------------------------------
// 4. API phiếu hỗ trợ (Support Tickets)
// ---------------------------------------------------------------------------
export interface SupportTicketDto {
  supportTicketId: number;
  ticketCode?: string;
  ticketNumber?: string;
  submitterAccountId: number;
  submitterName?: string;
  handlerAccountId?: number | null;
  handlerName?: string | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
}

// API truy vấn và xử lý phiếu hỗ trợ người dùng
export const supportTicketsApi = {
  getTickets: async (params?: { status?: string; priority?: string; category?: string; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.priority && params.priority !== 'ALL') query.set('priority', params.priority);
    if (params?.category && params.category !== 'ALL') query.set('category', params.category);
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<ApiResponse<PagedResult<SupportTicketDto>>>(`/api/support-tickets?${query.toString()}`);
    return res.data.data;
  },

  getTicketById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<any>>(`/api/support-tickets/${id}`);
    return res.data.data;
  },

  addReply: async (id: number | string, payload: { body: string; attachmentUrl?: string; isInternalNote?: boolean }) => {
    const res = await apiClient.post<ApiResponse<any>>(`/api/support-tickets/${id}/replies`, payload);
    return res.data.data;
  },

  updateStatus: async (id: number | string, status: string) => {
    const res = await apiClient.patch<ApiResponse<SupportTicketDto>>(`/api/support-tickets/${id}/status`, { status });
    return res.data.data;
  },

  assignToMe: async (id: number | string) => {
    const res = await apiClient.patch<ApiResponse<SupportTicketDto>>(`/api/support-tickets/${id}/assign`);
    return res.data.data;
  }
};

// ---------------------------------------------------------------------------
// 5. API quản lý cơ sở đào tạo (Campuses)
// ---------------------------------------------------------------------------
export interface CampusDto {
  campusId: number;
  campusCode: string;
  campusName: string;
  address?: string;
  city: string;
  phone?: string;
  email?: string;
  directorName?: string;
  isActive: boolean;
  totalFaculty?: number;
  totalMajors?: number;
  activeCourseNodes?: number;
  serverPartition?: {
    nodeId: string;
    region: string;
    status: 'OPTIMAL' | 'DEGRADED' | 'MAINTENANCE';
    latencyMs: number;
    lastSyncAt: string;
    replicationLagSec: number;
    feedGlocalRouting: boolean;
  };
}

// API CRUD danh sách các cơ sở FPT
export const campusesApi = {
  getCampuses: async (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<ApiResponse<PagedResult<CampusDto>> | PagedResult<CampusDto>>(`/api/campuses?${query.toString()}`);
    return 'data' in res.data ? res.data.data : res.data;
  },

  getCampusById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<CampusDto> | CampusDto>(`/api/campuses/${id}`);
    return 'data' in res.data ? res.data.data : res.data;
  },

  createCampus: async (payload: { campusCode: string; campusName: string; address?: string; city?: string; phone?: string; email?: string; directorName?: string; isActive?: boolean }) => {
    const res = await apiClient.post<ApiResponse<CampusDto> | CampusDto>('/api/campuses', payload);
    return 'data' in res.data ? res.data.data : res.data;
  },

  updateCampus: async (id: number | string, payload: { campusId: number; campusName: string; address?: string; city?: string; phone?: string; email?: string; directorName?: string; isActive?: boolean }) => {
    const res = await apiClient.put<ApiResponse<CampusDto> | CampusDto>(`/api/campuses/${id}`, payload);
    return 'data' in res.data ? res.data.data : res.data;
  },

  deleteCampus: async (id: number | string) => {
    await apiClient.delete(`/api/campuses/${id}`);
  }
};

// ---------------------------------------------------------------------------
// 6. API quản lý chuyên ngành và ma trận chương trình học
// ---------------------------------------------------------------------------
export interface MajorItemDto {
  majorId: number;
  majorCode: string;
  majorName: string;
  code?: string;
  name?: string;
  description?: string;
  isActive: boolean;
  vietnameseName?: string;
  department?: string;
  headOfDepartment?: string;
  totalCreditsRequired?: number;
  durationSemesters?: number;
  totalCourses?: number;
  linkedCampusesCount?: number;
  linkedCurriculaCount?: number;
  curriculumRoadmap?: Array<{
    semester: number;
    semesterName: string;
    courses: Array<{
      code: string;
      title: string;
      credits: number;
      prerequisites: string[];
      isMandatory: boolean;
    }>;
  }>;
}

export type MajorListItem = MajorItemDto;

// API CRUD chuyên ngành và gắn môn học vào học kỳ
export const majorsApi = {
  getMajors: async (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<any>(`/api/majors?${query.toString()}`);
    const data = res.data?.data ?? res.data;
    if (data && Array.isArray(data.items)) {
      data.items = data.items.map((m: any) => ({
        ...m,
        code: m.majorCode ?? m.code,
        name: m.majorName ?? m.name,
      }));
    } else if (Array.isArray(data)) {
      return data.map((m: any) => ({
        ...m,
        code: m.majorCode ?? m.code,
        name: m.majorName ?? m.name,
      }));
    }
    return data;
  },

  getMajorById: async (id: number | string) => {
    const res = await apiClient.get<any>(`/api/majors/${id}`);
    return res.data?.data ?? res.data;
  },

  getMajorByCode: async (code: string) => {
    const res = await apiClient.get<any>(`/api/majors/code/${code}`);
    return res.data?.data ?? res.data;
  },

  createMajor: async (payload: { majorCode: string; majorName: string; vietnameseName?: string; description?: string; department?: string; headOfDepartment?: string; totalCreditsRequired?: number; isActive?: boolean }) => {
    const res = await apiClient.post<any>('/api/majors', payload);
    return res.data?.data ?? res.data;
  },

  updateMajor: async (id: number | string, payload: { majorName: string; description?: string; isActive?: boolean }) => {
    const res = await apiClient.put<any>(`/api/majors/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  deleteMajor: async (id: number | string) => {
    await apiClient.delete(`/api/majors/${id}`);
  },

  addCourseToSemester: async (majorId: number | string, payload: { semesterNumber: number; courseCode: string; courseTitle: string; credits: number; prerequisites?: string[]; isMandatory?: boolean }) => {
    const res = await apiClient.post<any>(`/api/majors/${majorId}/curriculum-courses`, payload);
    return res.data?.data ?? res.data;
  },

  removeCourseFromSemester: async (majorId: number | string, courseCode: string, semester: number = 1) => {
    const res = await apiClient.delete<any>(`/api/majors/${majorId}/curriculum-courses/${courseCode}?semester=${semester}`);
    return res.data?.data ?? res.data;
  }
};

// ---------------------------------------------------------------------------
// 6.5 API quản lý chuyên ngành hẹp (Specializations)
// ---------------------------------------------------------------------------
export interface SpecializationItemDto {
  specializationId: number;
  majorId: number;
  majorCode: string;
  majorName: string;
  specializationCode: string;
  specializationName: string;
  description?: string;
  isActive: boolean;
  curriculaCount: number;
  createdByStaffId?: number;
  updatedByStaffId?: number;
  createdAt: string;
  updatedAt: string;
  curricula?: Array<{
    curriculumId: number;
    curriculumCode: string;
    curriculumName: string;
    description?: string;
    effectiveFromYear: number;
    effectiveToYear?: number;
    isActive: boolean;
    totalCourses: number;
  }>;
}

// API CRUD chuyên ngành hẹp
export const specializationsApi = {
  getSpecializations: async (params?: { search?: string; majorId?: number | string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.majorId) query.set('majorId', String(params.majorId));
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<any>(`/api/specializations?${query.toString()}`);
    return res.data?.data ?? res.data;
  },

  getSpecializationById: async (id: number | string) => {
    const res = await apiClient.get<any>(`/api/specializations/${id}`);
    return res.data?.data ?? res.data;
  },

  createSpecialization: async (payload: { majorId: number | string; specializationCode: string; specializationName: string; description?: string; isActive?: boolean }) => {
    const res = await apiClient.post<any>('/api/specializations', payload);
    return res.data?.data ?? res.data;
  },

  updateSpecialization: async ({ id, payload }: { id: number | string; payload: { specializationName: string; description?: string; isActive?: boolean } }) => {
    const res = await apiClient.put<any>(`/api/specializations/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  deleteSpecialization: async (id: number | string) => {
    const res = await apiClient.delete<any>(`/api/specializations/${id}`);
    return res.data?.data ?? res.data;
  }
};

// ---------------------------------------------------------------------------
// 7. API quản lý môn học (Course Nodes)
// ---------------------------------------------------------------------------
export interface CourseNodeDto {
  courseNodeId: number;
  courseCode: string;
  courseName: string;
  id?: string | number;
  code?: string;
  name?: string;
  title?: string;
  credits?: number;
  creditCount?: number;
  semester?: number | string;
  majorCode?: string;
  majorId?: number;
  description?: string;
  isActive: boolean;
  vietnameseTitle?: string;
  department?: string;
  syllabusVersion?: string;
  learningObjectives?: string[];
  campusOfferings?: Array<{
    campusCode: string;
    activeClasses: number;
    enrolledStudents: number;
    lecturers: string[];
  }>;
  topics?: Array<{
    id: string;
    title: string;
    order: number;
    estimatedHours: number;
  }>;
}

export type CourseNodeListItem = CourseNodeDto;

// API CRUD môn học và theo dõi môn học
export const courseNodesApi = {
  getCourseNodes: async (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const normalize = (data: any) => {
      if (data && Array.isArray(data.items)) {
        data.items = data.items.map((c: any) => ({
          ...c,
          id: c.courseId ?? c.courseNodeId ?? c.id,
          courseId: c.courseId ?? c.courseNodeId ?? c.id,
          courseNodeId: c.courseId ?? c.courseNodeId ?? c.id,
          code: c.courseCode ?? c.code,
          name: c.courseName ?? c.name,
          title: c.courseName ?? c.title,
          credits: c.creditCount ?? c.credits ?? 3,
        }));
      } else if (Array.isArray(data)) {
        return data.map((c: any) => ({
          ...c,
          id: c.courseId ?? c.courseNodeId ?? c.id,
          courseId: c.courseId ?? c.courseNodeId ?? c.id,
          courseNodeId: c.courseId ?? c.courseNodeId ?? c.id,
          code: c.courseCode ?? c.code,
          name: c.courseName ?? c.name,
          title: c.courseName ?? c.title,
          credits: c.creditCount ?? c.credits ?? 3,
        }));
      }
      return data;
    };

    try {
      const res = await apiClient.get<any>(`/api/courses?${query.toString()}`);
      return normalize(res.data?.data ?? res.data);
    } catch {
      const res = await apiClient.get<any>(`/api/course-nodes?${query.toString()}`);
      return normalize(res.data?.data ?? res.data);
    }
  },

  getCourseNodeById: async (id: number | string) => {
    try {
      const res = await apiClient.get<any>(`/api/courses/${id}`);
      return res.data?.data ?? res.data;
    } catch {
      const res = await apiClient.get<any>(`/api/course-nodes/${id}`);
      return res.data?.data ?? res.data;
    }
  },

  createCourseNode: async (payload: { courseCode: string; courseName: string; description?: string; creditCount?: number; isActive?: boolean }) => {
    try {
      const res = await apiClient.post<any>('/api/courses', payload);
      return res.data?.data ?? res.data;
    } catch (e: any) {
      if (e?.response?.status === 404) {
        const res = await apiClient.post<any>('/api/course-nodes', payload);
        return res.data?.data ?? res.data;
      }
      throw e;
    }
  },

  updateCourseNode: async (id: number | string, payload: { courseCode?: string; courseName: string; description?: string; creditCount?: number; isActive?: boolean }) => {
    const fullPayload = {
      courseCode: payload.courseCode ?? '',
      courseName: payload.courseName,
      description: payload.description,
      creditCount: payload.creditCount,
      isActive: payload.isActive ?? true
    };
    try {
      const res = await apiClient.put<any>(`/api/courses/${id}`, fullPayload);
      return res.data?.data ?? res.data;
    } catch {
      const res = await apiClient.put<any>(`/api/course-nodes/${id}`, fullPayload);
      return res.data?.data ?? res.data;
    }
  },

  followCourse: async (id: number | string) => {
    const res = await apiClient.post<any>(`/api/courses/${id}/follow`);
    return res.data?.data ?? res.data;
  },

  unfollowCourse: async (id: number | string) => {
    const res = await apiClient.delete<any>(`/api/courses/${id}/follow`);
    return res.data?.data ?? res.data;
  },

  deleteCourseNode: async (id: number | string) => {
    try {
      await apiClient.delete(`/api/courses/${id}`);
    } catch {
      await apiClient.delete(`/api/course-nodes/${id}`);
    }
  }
};

export const coursesApi = courseNodesApi;

// ---------------------------------------------------------------------------
// 8. API quy tắc điểm uy tín (Go Interaction Service)
// ---------------------------------------------------------------------------
// API quản lý quy tắc cộng/trừ điểm uy tín
export const reputationApi = {
  getRules: async (): Promise<ReputationRule[]> => {
    const res = await apiClient.get<ReputationRule[] | { data: any[] }>('/api/reputation/rules');
    const rawList = Array.isArray(res.data) ? res.data : (res.data.data || []);
    return rawList.map((r: any) => ({
      id: String(r.id ?? r.rule_id ?? r.rule_code ?? r.code ?? ""),
      actionCode: r.actionCode || r.rule_code || r.code || '',
      actionName: r.actionName || r.rule_name || r.name || 'Unnamed Rule',
      category: (r.category || (r.event_type?.includes('QUESTION') ? 'DISCUSSION' : r.event_type?.includes('REPORT') ? 'COMMUNITY' : (r.points_delta ?? r.pointDelta ?? 0) < 0 ? 'PENALTY' : 'CONTENT')) as any,
      pointDelta: typeof r.pointDelta === 'number' ? r.pointDelta : (r.points_delta ?? 0),
      description: r.description || '',
      dailyCap: r.dailyCap ?? r.daily_limit ?? 0,
      cooldownSeconds: r.cooldownSeconds ?? 0,
      isActive: r.isActive ?? r.is_active ?? true,
      lastUpdated: r.lastUpdated || r.updated_at || new Date().toISOString(),
      updatedBy: r.updatedBy || 'System Policy Engine',
    }));
  },

  getRuleById: async (id: number | string): Promise<ReputationRule> => {
    const res = await apiClient.get<any>(`/api/reputation/rules/${id}`);
    const r = res.data;
    return {
      id: String(r.id || r.rule_id || id),
      actionCode: r.actionCode || r.rule_code || '',
      actionName: r.actionName || r.rule_name || 'Rule',
      category: (r.category || 'DISCUSSION') as any,
      pointDelta: r.pointDelta ?? r.points_delta ?? 0,
      description: r.description || '',
      dailyCap: r.dailyCap ?? r.daily_limit ?? 0,
      cooldownSeconds: r.cooldownSeconds ?? 0,
      isActive: r.isActive ?? r.is_active ?? true,
      lastUpdated: r.lastUpdated || r.updated_at || new Date().toISOString(),
      updatedBy: r.updatedBy || 'Policy Engine',
    };
  },

  createRule: async (payload: { actionCode: string; actionName: string; category: string; pointDelta: number; dailyCap: number; description?: string }) => {
    const res = await apiClient.post<any>('/api/admin/reputation/rules', payload);
    return res.data;
  },

  updateRule: async (id: number | string, payload: { actionName: string; category?: string; pointDelta: number; dailyCap: number; description?: string; isActive?: boolean }) => {
    const res = await apiClient.put<any>(`/api/admin/reputation/rules/${id}`, {
      rule_name: payload.actionName, points_delta: payload.pointDelta,
      daily_limit: payload.dailyCap, description: payload.description, is_active: payload.isActive,
    });
    return res.data;
  },

  processEvent: async (payload: { userId: number; actionCode: string; targetId?: number; pointDeltaOverride?: number }) => {
    const res = await apiClient.post('/api/reputation/events', payload);
    return res.data;
  }
};

// ---------------------------------------------------------------------------
// 9. API huy hiệu thành tích (Go Interaction Service)
// ---------------------------------------------------------------------------
// API quản lý, trao và thu hồi huy hiệu thành tích
export const badgesApi = {
  getBadges: async (): Promise<DetailedBadge[]> => {
    const res = await apiClient.get<DetailedBadge[] | { data: any[] }>('/api/badges');
    const rawList = Array.isArray(res.data) ? res.data : (res.data.data || []);
    return rawList.map((b: any) => ({
      id: String(b.id ?? b.badge_id ?? b.badge_code ?? b.code ?? ""),
      code: b.code || b.badge_code || '',
      name: b.name || b.badge_name || 'Unnamed Badge',
      description: b.description || '',
      icon: b.icon || b.icon_url || 'Sparkles',
      tier: (b.tier || ((b.criteria_value ?? b.pointValue ?? 0) >= 500 ? 'LEGENDARY' : (b.criteria_value ?? b.pointValue ?? 0) >= 100 ? 'PLATINUM' : (b.criteria_value ?? b.pointValue ?? 0) >= 10 ? 'GOLD' : 'SILVER')) as any,
      category: (b.category || (b.criteria_type?.includes('QUESTION') ? 'CONTRIBUTOR' : b.criteria_type?.includes('MOD') ? 'MODERATOR' : 'COMMUNITY')) as any,
      triggerCriteria: b.triggerCriteria || b.criteria_type || 'Custom Criteria',
      pointValue: b.pointValue ?? (b.criteria_value ?? 0),
      awardedCount: b.awardedCount ?? 0,
      isActive: b.isActive ?? b.is_active ?? true,
      createdAt: b.createdAt || b.created_at || new Date().toISOString(),
    }));
  },

  getBadgeById: async (id: number | string): Promise<DetailedBadge> => {
    const res = await apiClient.get<any>(`/api/admin/badges/${id}`);
    const b = res.data;
    return {
      id: String(b.id || b.badge_id || id),
      code: b.code || b.badge_code || '',
      name: b.name || b.badge_name || 'Badge',
      description: b.description || '',
      icon: b.icon || b.icon_url || 'Sparkles',
      tier: (b.tier || 'GOLD') as any,
      category: (b.category || 'CONTRIBUTOR') as any,
      triggerCriteria: b.triggerCriteria || b.criteria_type || '',
      pointValue: b.pointValue ?? b.criteria_value ?? 0,
      awardedCount: b.awardedCount ?? 0,
      isActive: b.isActive ?? b.is_active ?? true,
      createdAt: b.createdAt || b.created_at || new Date().toISOString(),
    };
  },

  createBadge: async (payload: { code: string; name: string; description?: string; tier?: string; category?: string; triggerCriteria?: string; pointValue?: number }) => {
    const res = await apiClient.post<any>('/api/admin/badges', payload);
    return res.data;
  },

  updateBadge: async (id: number | string, payload: { name: string; description?: string; tier?: string; category?: string; triggerCriteria?: string; pointValue?: number; isActive?: boolean }) => {
    const res = await apiClient.put<any>(`/api/admin/badges/${id}`, {
      badge_name: payload.name, description: payload.description,
      criteria_type: payload.triggerCriteria, criteria_value: payload.pointValue, is_active: payload.isActive,
    });
    return res.data;
  },

  deleteBadge: async (id: number | string) => {
    await apiClient.delete(`/api/admin/badges/${id}`);
  },

  awardBadge: async (payload: { userId: number; badgeId: number; reason?: string }) => {
    const res = await apiClient.post('/api/admin/badges/award', payload);
    return res.data;
  },

  revokeBadge: async (userBadgeId: number | string, reason?: string) => {
    const res = await apiClient.post(`/api/admin/badges/revoke/${userBadgeId}`, { reason });
    return res.data;
  }
};

// ---------------------------------------------------------------------------
// 10. API nhật ký kiểm toán hệ thống (Audit Logs)
// ---------------------------------------------------------------------------
export interface AuditLogDto {
  auditLogId: number;
  actorAccountId?: number;
  actorUserId?: number;
  actorRole?: string;
  actionType: string;
  entityType: string;
  entityId?: number;
  ipAddress?: string;
  createdAt: string;
}

// API tra cứu và xuất file nhật ký kiểm toán
export const auditLogsApi = {
  getLogs: async (params?: { actionType?: string; entityType?: string; actorAccountId?: number; fromUtc?: string; toUtc?: string; searchTerm?: string; pageNumber?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.actionType && params.actionType !== 'ALL') query.set('actionType', params.actionType);
    if (params?.entityType && params.entityType !== 'ALL') query.set('entityType', params.entityType);
    if (params?.actorAccountId) query.set('actorAccountId', String(params.actorAccountId));
    if (params?.fromUtc) query.set('fromUtc', params.fromUtc);
    if (params?.toUtc) query.set('toUtc', params.toUtc);
    if (params?.searchTerm) query.set('searchTerm', params.searchTerm);
    if (params?.pageNumber) query.set('pageNumber', String(params.pageNumber));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const res = await apiClient.get<ApiResponse<PagedResult<AuditLogDto>>>(`/api/audit-logs?${query.toString()}`);
    return res.data.data;
  },

  getLogDetail: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<any>>(`/api/audit-logs/${id}`);
    return res.data.data;
  },

  exportLogs: async (format: 'csv' | 'json' = 'csv', filters?: Record<string, any>) => {
    const query = new URLSearchParams({ format });
    if (filters?.actionType) query.set('actionType', filters.actionType);
    if (filters?.entityType) query.set('entityType', filters.entityType);

    const res = await apiClient.get(`/api/audit-logs/export?${query.toString()}`, {
      responseType: 'blob'
    });

    const blob = new Blob([res.data], { type: format === 'csv' ? 'text/csv' : 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fhub_audit_logs_${new Date().toISOString().split('T')[0]}.${format}`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
};

// ---------------------------------------------------------------------------
// 11. API kiểm tra sức khỏe và đo độ trễ các microservice
// ---------------------------------------------------------------------------
// API kiểm tra trạng thái hoạt động của toàn bộ microservice
export const healthApi = {
  checkAllServices: async () => {
    const services = [
      { name: 'Identity Service', port: 5111, path: '/api/health/identity', v: '20261106_b2' },
      { name: 'Taxonomy Service', port: 5255, path: '/api/health/taxonomy' },
      { name: 'Governance Service', port: 5249, path: '/api/health/governance' },
      { name: 'Interaction Service', port: 8081, path: '/api/health/interaction' },
      { name: 'Communication Service', port: 8082, path: '/api/health/communication' },
      { name: 'Content Service', port: 5121, path: '/api/health/content' },
      { name: 'Profile Service', port: 5267, path: '/api/health/profile' },
      { name: 'AI Service', port: 8000, path: '/api/ai/health' }
    ];

    const results = await Promise.allSettled(
      services.map(async (s) => {
        const start = performance.now();
        try {
          const res = await fetch(s.path, { signal: AbortSignal.timeout(3500) });
          const latency = Math.round(performance.now() - start);
          if (res.ok) {
            return { name: s.name, status: 'HEALTHY' as const, latencyMs: latency as number | null, uptime: '99.99%' as string | null, checkedAt: new Date().toISOString() };
          }
          return { name: s.name, status: 'DOWN' as const, latencyMs: latency as number | null, uptime: '0.00%' as string | null, checkedAt: new Date().toISOString() };
        } catch {
          const latency = Math.round(performance.now() - start);
          return { name: s.name, status: 'DOWN' as const, latencyMs: latency as number | null, uptime: '0.00%' as string | null, checkedAt: new Date().toISOString() };
        }
      })
    );

    return results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      return { name: services[i].name, status: 'UNKNOWN' as const, latencyMs: null as number | null, uptime: null as string | null, checkedAt: new Date().toISOString() };
    });
  }
};

// ---------------------------------------------------------------------------
// 12. API quản trị và kiểm duyệt nội dung cộng đồng
// ---------------------------------------------------------------------------
export interface ContentReportItem {
  contentReportId: number;
  reporterUserId: number;
  reporterName?: string;
  targetType: string;
  targetId: number;
  reason: string;
  details?: string;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  resolutionNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface ProcessReportPayload {
  status: 'RESOLVED' | 'DISMISSED';
  resolutionNote?: string;
  actionType?: string;
  actionReason?: string;
}

export interface ModerationContentItem {
  contentId: number;
  contentType: string;
  title: string;
  authorId: number;
  authorName?: string;
  nodeId?: number;
  status: string;
  isPinned: boolean;
  areCommentsLocked: boolean;
  pendingReportsCount: number;
  createdAt: string;
}

export interface ModerationActionResponse {
  success: boolean;
  message: string;
  contentId: number;
  contentType: string;
  action: string;
  performedByStaffId: number;
  timestamp: string;
}

export interface IssueWarningPayload {
  warningType: string;
  warningMessage: string;
  relatedEntityId?: number;
  relatedEntityType?: string;
}

// API gửi, xử lý báo cáo vi phạm và kiểm duyệt nội dung cộng đồng
export const governanceModerationApi = {
  // Gửi báo cáo vi phạm mới (dành cho người dùng đã đăng nhập)
  createReport: async (payload: {
    targetType: string;
    targetId: number;
    reasonCode: string;
    description?: string;
    evidenceUrl?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<ContentReportItem>>('/api/governance/reports', payload);
    return res.data.data;
  },

  // Hàng đợi báo cáo vi phạm
  getReports: async (params?: { status?: string; targetType?: string; pageNumber?: number; pageSize?: number }) => {
    const res = await apiClient.get<ApiResponse<PagedResult<ContentReportItem>>>('/api/governance/reports', { params });
    const data = res.data.data;
    return { ...data, items: data.items.map((r: ContentReportItem & { reasonCode?: string; description?: string; submittedAt?: string }) => ({
      ...r, reason: r.reason || r.reasonCode || '', details: r.details || r.description,
      createdAt: r.createdAt || r.submittedAt || '',
    })) };
  },

  getReportById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<ContentReportItem>>(`/api/governance/reports/${id}`);
    return res.data.data;
  },

  processReport: async (id: number | string, payload: ProcessReportPayload) => {
    const res = await apiClient.post<ApiResponse<ContentReportItem>>(`/api/governance/reports/${id}/process`, payload);
    return res.data.data;
  },

  // Kiểm duyệt nội dung cộng đồng (khóa, ẩn, ghim, cảnh cáo)
  getContentList: async (params?: { contentType?: string; status?: string; nodeId?: number; search?: string; pageNumber?: number; pageSize?: number }) => {
    const res = await apiClient.get<ApiResponse<PagedResult<ModerationContentItem>>>('/api/governance/moderation/content', { params });
    const data = res.data.data;
    return { ...data, items: data.items.map((c: ModerationContentItem & { id?: number; authorUserId?: number; courseNodeId?: number; reportCount?: number }) => ({
      ...c, contentId: c.contentId ?? c.id ?? 0, authorId: c.authorId ?? c.authorUserId ?? 0,
      nodeId: c.nodeId ?? c.courseNodeId, pendingReportsCount: c.pendingReportsCount ?? c.reportCount ?? 0,
    })) };
  },

  getContentDetail: async (contentType: string, contentId: number | string) => {
    const res = await apiClient.get<ApiResponse<any>>(`/api/governance/moderation/content/${contentType}/${contentId}`);
    return res.data.data;
  },

  lockDiscussion: async (discussionId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/discussions/${discussionId}/lock`, { reason });
    return res.data.data;
  },

  unlockDiscussion: async (discussionId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/discussions/${discussionId}/unlock`, { reason });
    return res.data.data;
  },

  hideContent: async (contentType: string, contentId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/content/${contentType}/${contentId}/hide`, { reason });
    return res.data.data;
  },

  unhideContent: async (contentType: string, contentId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/content/${contentType}/${contentId}/unhide`, { reason });
    return res.data.data;
  },

  pinDiscussion: async (nodeId: number | string, discussionId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/nodes/${nodeId}/pin/${discussionId}`, { reason });
    return res.data.data;
  },

  unpinDiscussion: async (nodeId: number | string, discussionId: number | string, reason?: string) => {
    const res = await apiClient.put<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/nodes/${nodeId}/unpin/${discussionId}`, { reason });
    return res.data.data;
  },

  issueWarning: async (userId: number | string, payload: IssueWarningPayload) => {
    const res = await apiClient.post<ApiResponse<ModerationActionResponse>>(`/api/governance/moderation/users/${userId}/warn`, payload);
    return res.data.data;
  },
};

// ---------------------------------------------------------------------------
// 13. API thẻ ngữ nghĩa (Taxonomy Service)
// ---------------------------------------------------------------------------
export interface SemanticTagItemDto {
  semanticTagId: number;
  tagName: string;
  description?: string;
  isAiGenerated: boolean;
  status: 'ACTIVE' | 'MERGED' | 'DEPRECATED' | 'INACTIVE';
  usageCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateSemanticTagPayload {
  tagName: string;
  description?: string;
  isAiGenerated?: boolean;
  status?: string;
}

export interface UpdateSemanticTagPayload {
  tagName: string;
  description?: string;
  status?: string;
}

export interface MergeSemanticTagsPayload {
  destinationTagId: number;
  sourceTagIds: number[];
}

// API quản lý và gộp thẻ ngữ nghĩa (Semantic Tags)
export const semanticTagsApi = {
  getTags: async (params?: { search?: string; status?: string; isAiGenerated?: boolean; sortBy?: string; sortDir?: string; pageNumber?: number; pageSize?: number }) => {
    const res = await apiClient.get<ApiResponse<PagedResult<SemanticTagItemDto>>>('/api/semantic-tags', { params });
    return res.data.data;
  },
  getTagById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<SemanticTagItemDto>>(`/api/semantic-tags/${id}`);
    return res.data.data;
  },
  createTag: async (payload: CreateSemanticTagPayload) => {
    const res = await apiClient.post<ApiResponse<SemanticTagItemDto>>('/api/semantic-tags', payload);
    return res.data.data;
  },
  updateTag: async (id: number | string, payload: UpdateSemanticTagPayload) => {
    const res = await apiClient.put<ApiResponse<SemanticTagItemDto>>(`/api/semantic-tags/${id}`, payload);
    return res.data.data;
  },
  mergeTags: async (payload: MergeSemanticTagsPayload) => {
    const res = await apiClient.post<ApiResponse<{ destinationTagId: number; affectedEntitiesCount: number; message: string }>>('/api/semantic-tags/merge', payload);
    return res.data.data;
  },
  deleteTag: async (id: number | string) => {
    const res = await apiClient.delete<ApiResponse<any>>(`/api/semantic-tags/${id}`);
    return res.data.data;
  },
};

// ---------------------------------------------------------------------------
// 14. API quản lý tài khoản nhân sự (Identity Service)
// ---------------------------------------------------------------------------
export interface StaffSummaryDto {
  staffId: number;
  email: string;
  fullName: string;
  staffCode: string;
  role: string;
  department: string;
  campus: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface CreateStaffPayload {
  email: string;
  fullName: string;
  staffCode: string;
  role: string;
  department: string;
  campus: string;
  password?: string;
}

export interface UpdateStaffPayload {
  fullName?: string;
  department?: string;
  campus?: string;
  role?: string;
}

// API CRUD và cập nhật trạng thái tài khoản nhân sự
export const staffApi = {
  getStaffList: async (params?: { search?: string; role?: string; campus?: string; status?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
    const res = await apiClient.get<ApiResponse<PagedResult<StaffSummaryDto>>>('/api/staff', { params });
    const data = res.data.data;
    return { ...data, items: data.items.map((s: StaffSummaryDto & { roleCode?: string; accountStatus?: string; isActive?: boolean }) => ({
      ...s, role: s.role || s.roleCode || '', status: s.status || s.accountStatus || (s.isActive ? 'ACTIVE' : 'INACTIVE'),
    })) };
  },
  getStaffById: async (id: number | string) => {
    const res = await apiClient.get<ApiResponse<StaffSummaryDto>>(`/api/staff/${id}`);
    return res.data.data;
  },
  createStaff: async (payload: CreateStaffPayload) => {
    const res = await apiClient.post<ApiResponse<StaffSummaryDto>>('/api/staff', payload);
    return res.data.data;
  },
  updateStaff: async (id: number | string, payload: UpdateStaffPayload) => {
    const res = await apiClient.put<ApiResponse<StaffSummaryDto>>(`/api/staff/${id}`, payload);
    return res.data.data;
  },
  updateStatus: async (id: number | string, newStatus: string, reason?: string) => {
    const res = await apiClient.patch<ApiResponse<StaffSummaryDto>>(`/api/staff/${id}/status`, { newStatus, reason });
    return res.data.data;
  },
  deleteStaff: async (id: number | string) => {
    const res = await apiClient.delete<ApiResponse<any>>(`/api/staff/${id}`);
    return res.data.data;
  },
};

