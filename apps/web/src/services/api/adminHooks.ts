import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  dashboardApi,
  userManagementApi,
  supportTicketsApi,
  campusesApi,
  majorsApi,
  courseNodesApi,
  reputationApi,
  badgesApi,
  auditLogsApi,
  healthApi,
  authApi,
  specializationsApi
} from './adminApi';

// ---------------------------------------------------------------------------
// 1. Hook lấy thống kê Admin Dashboard
// ---------------------------------------------------------------------------
export const useAdminDashboardStats = (timeframe: string = 'Today') => {
  return useQuery({
    queryKey: ['admin', 'dashboard', timeframe],
    queryFn: () => dashboardApi.getStats(timeframe),
    staleTime: 30000,
    refetchOnWindowFocus: false
  });
};

// ---------------------------------------------------------------------------
// 2. Các Hook quản lý tài khoản người dùng và phân quyền quản trị
// ---------------------------------------------------------------------------
export const useGovernanceAccounts = (params?: { search?: string; role?: string; campus?: string; status?: string; governanceRole?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'users-accounts', params],
    queryFn: () => userManagementApi.getAccounts(params),
    staleTime: 30000
  });
};

export const useGovernanceAccountDetail = (id?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'users-accounts', id],
    queryFn: () => userManagementApi.getAccountById(id!),
    enabled: !!id
  });
};

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { email: string; fullName?: string; studentId?: string; role?: string; campus?: string; major?: string; password?: string }) =>
      userManagementApi.createUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useApplyGovernanceAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: { actionType: 'SUSPEND' | 'MUTE' | 'WARN'; reason: string; expiresAt?: string } }) =>
      userManagementApi.applyAction(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useUpdateGovernanceRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: number | string; role: string }) =>
      userManagementApi.updateRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
    }
  });
};

export const useAssignUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleCode }: { userId: number | string; roleCode: string }) =>
      authApi.assignRole(userId, roleCode),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts', String(variables.userId)] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-roles'] });
    }
  });
};

export const useRevokeUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleCode }: { userId: number | string; roleCode: string }) =>
      authApi.revokeRole(userId, roleCode),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts', String(variables.userId)] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-roles'] });
    }
  });
};

export const useUpdateUserAccountStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: { newStatus: 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING' | 'PENDING_VERIFICATION' | 'DELETED'; reason?: string } }) =>
      userManagementApi.updateAccountStatus(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts', String(variables.id)] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
    }
  });
};

export const useDeleteUserAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number | string; reason?: string }) =>
      userManagementApi.deleteAccount(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
    }
  });
};

export const useWipeGovernanceAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number | string; reason?: string }) =>
      userManagementApi.wipeAccount(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useProcessVerification = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string } }) =>
      userManagementApi.processVerification(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'manual-verifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'manual-verifications', 'user', String(variables.id)] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'governance-accounts'] });
    }
  });
};

export const useUserVerification = (userId?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'manual-verifications', 'user', String(userId)],
    queryFn: () => userManagementApi.getVerificationByUserId(userId!),
    enabled: !!userId,
  });
};

export const useManualVerificationsList = (status?: string) => {
  return useQuery({
    queryKey: ['admin', 'manual-verifications', status],
    queryFn: () => userManagementApi.getVerificationsList(status),
    staleTime: 30000,
  });
};

// ---------------------------------------------------------------------------
// 3. Các Hook quản lý phiếu hỗ trợ (Support Tickets)
// ---------------------------------------------------------------------------
export const useSupportTickets = (params?: { status?: string; priority?: string; category?: string; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'support-tickets', params],
    queryFn: () => supportTicketsApi.getTickets(params),
    staleTime: 20000
  });
};

export const useSupportTicketDetail = (id?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'support-tickets', id],
    queryFn: () => supportTicketsApi.getTicketById(id!),
    enabled: !!id
  });
};

export const useAddTicketReply = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: { body: string; attachmentUrl?: string; isInternalNote?: boolean } }) =>
      supportTicketsApi.addReply(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
    }
  });
};

export const useUpdateTicketStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number | string; status: string }) =>
      supportTicketsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useAssignTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => supportTicketsApi.assignToMe(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 4. Các Hook quản lý cơ sở đào tạo (Campuses)
// ---------------------------------------------------------------------------
export const useCampuses = (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'campuses', params],
    queryFn: () => campusesApi.getCampuses(params),
    staleTime: 60000
  });
};

export const useCampusDetail = (id?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'campuses', id],
    queryFn: () => campusesApi.getCampusById(id!),
    enabled: !!id
  });
};

export const useCreateCampus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: campusesApi.createCampus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campuses'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useUpdateCampus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: any }) =>
      campusesApi.updateCampus(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campuses'] });
    }
  });
};

export const useDeleteCampus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: campusesApi.deleteCampus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campuses'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 5. Các Hook quản lý chuyên ngành (Majors)
// ---------------------------------------------------------------------------
export const useMajors = (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'majors', params],
    queryFn: () => majorsApi.getMajors(params),
    staleTime: 60000
  });
};

export const useMajorDetail = (codeOrId?: string | number) => {
  return useQuery({
    queryKey: ['admin', 'majors', codeOrId],
    queryFn: () => {
      if (!codeOrId) return null;
      if (typeof codeOrId === 'number' || /^\d+$/.test(String(codeOrId))) {
        return majorsApi.getMajorById(codeOrId);
      }
      return majorsApi.getMajorByCode(String(codeOrId));
    },
    enabled: !!codeOrId
  });
};

export const useCreateMajor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: majorsApi.createMajor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useUpdateMajor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: any }) =>
      majorsApi.updateMajor(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
    }
  });
};

export const useDeleteMajor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: majorsApi.deleteMajor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useAddCourseToSemester = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ majorId, payload }: { majorId: number | string; payload: any }) =>
      majorsApi.addCourseToSemester(majorId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors', variables.majorId] });
    }
  });
};

export const useRemoveCourseFromSemester = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ majorId, courseCode, semester }: { majorId: number | string; courseCode: string; semester?: number }) =>
      majorsApi.removeCourseFromSemester(majorId, courseCode, semester),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors', variables.majorId] });
    }
  });
};

// ---------------------------------------------------------------------------
// 5.5 Các Hook quản lý chuyên ngành hẹp (Specializations)
// ---------------------------------------------------------------------------
export const useSpecializations = (params?: { search?: string; majorId?: number | string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'specializations', params],
    queryFn: () => specializationsApi.getSpecializations(params),
    staleTime: 60000
  });
};

export const useSpecializationDetail = (id?: string | number) => {
  return useQuery({
    queryKey: ['admin', 'specializations', id],
    queryFn: () => {
      if (!id) return null;
      return specializationsApi.getSpecializationById(id);
    },
    enabled: !!id
  });
};

export const useCreateSpecialization = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: specializationsApi.createSpecialization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'specializations'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useUpdateSpecialization = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: specializationsApi.updateSpecialization,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'specializations'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'specializations', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
    }
  });
};

export const useDeleteSpecialization = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: specializationsApi.deleteSpecialization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'specializations'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'majors'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 6. Các Hook quản lý môn học (Course Nodes)
// ---------------------------------------------------------------------------
export const useCourseNodes = (params?: { search?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'course-nodes', params],
    queryFn: () => courseNodesApi.getCourseNodes(params),
    staleTime: 60000
  });
};

export const useCourseNodeDetail = (id?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'course-nodes', id],
    queryFn: () => courseNodesApi.getCourseNodeById(id!),
    enabled: !!id
  });
};

export const useCreateCourseNode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: courseNodesApi.createCourseNode,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'course-nodes'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

export const useUpdateCourseNode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: any }) =>
      courseNodesApi.updateCourseNode(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'course-nodes'] });
    }
  });
};

export const useDeleteCourseNode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: courseNodesApi.deleteCourseNode,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'course-nodes'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 7. Các Hook quản lý quy tắc điểm uy tín (Reputation Rules)
// ---------------------------------------------------------------------------
export const useReputationRules = () => {
  return useQuery({
    queryKey: ['admin', 'reputation-rules'],
    queryFn: () => reputationApi.getRules(),
    staleTime: 60000
  });
};

export const useCreateReputationRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reputationApi.createRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reputation-rules'] });
    }
  });
};

export const useUpdateReputationRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: any }) =>
      reputationApi.updateRule(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reputation-rules'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 8. Các Hook quản lý huy hiệu thành tích (Achievement Badges)
// ---------------------------------------------------------------------------
export const useBadges = () => {
  return useQuery({
    queryKey: ['admin', 'badges'],
    queryFn: () => badgesApi.getBadges(),
    staleTime: 60000
  });
};

export const useCreateBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: badgesApi.createBadge,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'badges'] });
    }
  });
};

export const useUpdateBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: any }) =>
      badgesApi.updateBadge(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'badges'] });
    }
  });
};

export const useDeleteBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: badgesApi.deleteBadge,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'badges'] });
    }
  });
};

export const useAwardBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: badgesApi.awardBadge,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'badges'] });
    }
  });
};

export const useRevokeBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userBadgeId, reason }: { userBadgeId: number | string; reason?: string }) =>
      badgesApi.revokeBadge(userBadgeId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'badges'] });
    }
  });
};

// ---------------------------------------------------------------------------
// 9. Các Hook tra cứu nhật ký kiểm toán (Audit Logs)
// ---------------------------------------------------------------------------
export const useAuditLogs = (params?: { actionType?: string; entityType?: string; actorAccountId?: number; fromUtc?: string; toUtc?: string; searchTerm?: string; pageNumber?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['admin', 'audit-logs', params],
    queryFn: () => auditLogsApi.getLogs(params),
    staleTime: 30000
  });
};

export const useAuditLogDetail = (id?: number | string) => {
  return useQuery({
    queryKey: ['admin', 'audit-logs', id],
    queryFn: () => auditLogsApi.getLogDetail(id!),
    enabled: !!id
  });
};

// ---------------------------------------------------------------------------
// 10. Hook theo dõi trạng thái sức khỏe hệ thống định kỳ
// ---------------------------------------------------------------------------
export const useSystemHealthStatus = () => {
  return useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => healthApi.checkAllServices(),
    refetchInterval: 15000,
    staleTime: 10000
  });
};
