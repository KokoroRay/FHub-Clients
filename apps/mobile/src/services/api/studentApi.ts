import { apiClient } from './client';
import {
  ApiResponse,
  BadgeDto,
  BookmarkItem,
  ConversationDto,
  DirectMessageDto,
  FollowStats,
  NotificationItem,
  PagedList,
  ReputationRuleDto,
  SupportTicketItem,
  UserBadgeDto,
  VoteStats,
} from '../../types';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

// ─── 1. Bookmarks API (Go Interaction Service) ────────────────────────────────
function normalizeBookmarkType(type?: string): string | undefined {
  if (!type || type === 'ALL') return undefined;
  const t = type.toUpperCase();
  if (t === 'MATERIAL' || t === 'STUDY_MATERIAL') return 'StudyMaterial';
  if (t === 'QUESTION') return 'Question';
  if (t === 'ARTICLE') return 'Article';
  if (t === 'WORKFLOW') return 'Workflow';
  if (t === 'ANSWER') return 'Answer';
  return type;
}

export const bookmarkApi = {
  getBookmarks: async (type?: string): Promise<BookmarkItem[]> => {
    const normalized = normalizeBookmarkType(type);
    const url = normalized ? `/api/bookmarks/filter?type=${normalized}` : '/api/bookmarks';
    const res = await apiClient.get<any>(url);
    const data = res.data?.data ?? res.data ?? [];
    if (!Array.isArray(data)) return [];
    return data.map((b: any) => ({
      id: String(b.bookmark_id ?? b.id ?? b.BookmarkId),
      bookmarkId: String(b.bookmark_id ?? b.id ?? b.BookmarkId),
      userId: b.engagement_account_id ?? b.user_id ?? b.userId,
      targetType: String(b.target_type ?? b.targetType ?? '').toUpperCase(),
      targetId: Number(b.external_target_id ?? b.target_id ?? b.targetId ?? 0),
      createdAt: b.created_at ?? b.createdAt ?? new Date().toISOString(),
      title: b.title,
      summary: b.summary,
      note: b.note ?? '',
    }));
  },

  addBookmark: async (targetType: string, targetId: number | string, note?: string): Promise<any> => {
    const normalized = normalizeBookmarkType(targetType) || 'Question';
    const res = await apiClient.post('/api/bookmarks', {
      target_type: normalized,
      external_target_id: Number(targetId),
      note: note || '',
    });
    return res.data;
  },

  removeBookmark: async (bookmarkId: number | string): Promise<void> => {
    await apiClient.delete(`/api/bookmarks/${bookmarkId}`);
  },
};

// ─── 2. Votes API (Go Interaction Service) ────────────────────────────────────
export const voteApi = {
  vote: async (payload: {
    target_type: 'ARTICLE' | 'QUESTION' | 'COMMENT' | 'WORKFLOW' | 'STUDY_MATERIAL' | 'ANSWER';
    target_id: number | string;
    vote_value: 1 | -1;
  }) => {
    const res = await apiClient.put<any>('/api/votes', {
      target_type: payload.target_type,
      target_id: Number(payload.target_id),
      vote_value: payload.vote_value,
    });
    return res.data?.data ?? res.data;
  },

  removeVote: async (targetType: string, targetId: number | string): Promise<void> => {
    await apiClient.delete(`/api/votes/${targetType}/${targetId}`);
  },

  getStats: async (targetType: string, targetId: number | string): Promise<VoteStats> => {
    const res = await apiClient.get<any>(`/api/votes/stats/${targetType}/${targetId}`);
    const data = res.data?.data ?? res.data ?? {};
    return {
      targetType: data.target_type ?? data.targetType ?? targetType,
      targetId: Number(data.target_id ?? data.targetId ?? targetId),
      upvotes: Number(data.upvote_count ?? data.upvotes ?? 0),
      downvotes: Number(data.downvote_count ?? data.downvotes ?? 0),
      score: Number(data.net_score ?? data.score ?? 0),
      myVoteValue: data.my_vote_value ?? data.myVoteValue ?? null,
    };
  },
};

// ─── 3. Notifications API (Go Communication Service) ──────────────────────────
export const notificationApi = {
  getNotifications: async (params?: { pageNumber?: number; pageSize?: number }): Promise<NotificationItem[]> => {
    const res = await apiClient.get<any>('/api/communication/notifications', { params });
    const raw =
      res.data?.data?.items ??
      res.data?.items ??
      res.data?.notifications ??
      (Array.isArray(res.data?.data) ? res.data.data : null) ??
      (Array.isArray(res.data) ? res.data : []);
    const list = Array.isArray(raw) ? raw : [];
    return list.map((item: any) => {
      const targetType = String(item.target_type ?? item.targetType ?? '').toUpperCase();
      const targetId = item.target_id ?? item.targetId;
      return {
        id: String(item.notification_id ?? item.notificationId ?? item.id),
        recipientId: item.recipient_account_id ?? item.recipientAccountId ?? item.recipientId,
        type: String(item.notification_type ?? item.notificationType ?? item.type ?? 'SYSTEM'),
        title: item.title ?? 'Thông báo FHub',
        message: item.body ?? item.message ?? '',
        actionUrl: item.action_url ?? item.actionUrl,
        targetType: targetType || undefined,
        targetId: targetId != null ? Number(targetId) : undefined,
        isRead: item.is_read !== undefined ? Boolean(item.is_read) : Boolean(item.isRead),
        createdAt: item.created_at ?? item.createdAt ?? '',
      };
    });
  },

  markAsRead: async (id: number | string): Promise<void> => {
    await apiClient.patch(`/api/communication/notifications/${id}/read`);
  },

  markAllAsRead: async (): Promise<void> => {
    await apiClient.patch('/api/communication/notifications/read-all');
  },

  deleteNotification: async (id: number | string): Promise<void> => {
    await apiClient.delete(`/api/communication/notifications/${id}`);
  },
};

// ─── 4. Direct Messages API (Go Communication Service) ────────────────────────
function extractStudentCodeFromText(text?: string): string | undefined {
  if (!text) return undefined;
  const m = String(text).match(/\b(CE\d+|SE\d+|HE\d+|DE\d+|QE\d+|SS\d+|SA\d+|HS\d+|HA\d+|CS\d+|CA\d+)\b/i);
  return m ? m[1].toUpperCase() : undefined;
}

export const directMessageApi = {
  getConversations: async (): Promise<ConversationDto[]> => {
    const res = await apiClient.get<any>('/api/communication/conversations');
    const rawList = res.data?.items ?? res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
    if (!Array.isArray(rawList)) return [];

    const baseList: ConversationDto[] = rawList.map((c: any) => {
      const participantId = Number(
        c.participantId ??
          c.other_participant?.user_id ??
          c.other_participant?.communication_account_id ??
          c.other_participant?.account_id ??
          0
      );
      const rawName = (c.participantName ?? c.title ?? '').trim();
      const rawAvatar =
        c.participantAvatar ??
        c.participant_avatar ??
        c.other_participant?.avatar_url ??
        c.other_participant?.avatarUrl ??
        '';
      return {
        conversationId: String(c.conversationId ?? c.conversation_id),
        participantId,
        participantName: rawName || (participantId ? `Sinh viên #${participantId}` : 'Thành viên FHub'),
        participantAvatar: rawAvatar ? normalizeMediaUrl(rawAvatar) : undefined,
        participantCode: c.participantCode ?? extractStudentCodeFromText(rawName),
        courseTag: c.courseTag ?? (c.conversation_type === 'GROUP' ? 'Nhóm học tập' : 'Tin nhắn trực tiếp'),
        role: c.role ?? 'Student',
        lastMessage: c.lastMessage ?? c.last_message_body ?? '',
        lastMessageType: c.lastMessageType ?? c.last_message_type,
        lastMessageAt: c.lastMessageAt ?? c.last_message_at ?? '',
        unreadCount: Number(c.unreadCount ?? c.unread_count ?? 0),
        isBlocked: Boolean(c.isBlocked),
      };
    });

    // Hydrate real participant name, avatar, and MSSV in parallel (matches Web FE)
    const hydrated = await Promise.all(
      baseList.map(async (item) => {
        if (!item.participantId) return item;
        try {
          let avatar = item.participantAvatar;
          let fullName = '';
          let studentCode = item.participantCode;
          let role = item.role;

          try {
            const prof = await profileApi.getProfile(item.participantId);
            if (prof) {
              fullName = prof.fullName || prof.displayName || prof.name || '';
              avatar = prof.avatarUrl || prof.avatar || avatar;
              studentCode = prof.studentCode || prof.mssv || studentCode;
              role = prof.major || prof.majorCode || prof.academicYear || role;
            }
          } catch {}

          if (!fullName || !avatar || !studentCode) {
            try {
              const userRes = await apiClient.get<any>(`/api/users/${item.participantId}`);
              const u = userRes.data?.data ?? userRes.data;
              if (u) {
                fullName = fullName || u.fullName || u.displayName || u.name || '';
                const uAvatar = u.avatarUrl || u.avatar;
                if (!avatar && uAvatar) avatar = normalizeMediaUrl(uAvatar);
                studentCode =
                  studentCode || u.studentCode || extractStudentCodeFromText(u.email);
              }
            } catch {}
          }

          return {
            ...item,
            participantName: fullName || item.participantName,
            participantAvatar: avatar ? normalizeMediaUrl(avatar) : item.participantAvatar,
            participantCode: studentCode || item.participantCode,
            role,
          };
        } catch {
          return item;
        }
      })
    );

    return hydrated;
  },

  getMessages: async (conversationId: string | number): Promise<DirectMessageDto[]> => {
    const res = await apiClient.get<any>(`/api/communication/conversations/${conversationId}/messages`);
    const rawList = res.data?.items ?? res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
    if (!Array.isArray(rawList)) return [];
    return rawList.map((m: any) => {
      const rawType = String(m.message_type ?? m.messageType ?? 'TEXT').toUpperCase();
      const rawAttach = m.attachment_url ?? m.attachmentUrl;
      const isImageOrGif =
        rawType === 'IMAGE' ||
        rawType === 'GIF' ||
        rawType === 'STICKER' ||
        /\.(gif|jpe?g|png|webp)($|\?)/i.test(rawAttach || '');
      const normalizedType = isImageOrGif
        ? rawType === 'STICKER'
          ? 'STICKER'
          : rawType === 'GIF' || /\.gif($|\?)/i.test(rawAttach || '')
          ? 'GIF'
          : 'IMAGE'
        : rawType || 'TEXT';
      const isRecalled = Boolean(
        m.deleted_at || m.deletedAt || m.status === 'DELETED' || String(m.content || m.body || '').includes('thu hồi')
      );
      return {
        messageId: String(m.messageId ?? m.message_id),
        conversationId: String(m.conversationId ?? m.conversation_id ?? conversationId),
        senderId: Number(m.senderId ?? m.sender_account_id ?? 0),
        senderName: m.senderName ?? (m.is_mine ? 'Bạn' : 'Thành viên FHub'),
        content: isRecalled ? '[Tin nhắn đã được thu hồi]' : m.content ?? m.body ?? '',
        messageType: normalizedType,
        attachmentUrl: isRecalled || !rawAttach ? undefined : normalizeMediaUrl(rawAttach),
        createdAt: m.createdAt ?? m.sent_at ?? '',
        status: isRecalled ? 'DELETED' : m.status ?? 'read',
        isRecalled,
      };
    });
  },

  sendMessage: async (
    conversationId: string | number,
    payload: string | { body?: string; messageType?: string; attachmentUrl?: string }
  ): Promise<DirectMessageDto> => {
    const isObj = typeof payload === 'object' && payload !== null;
    const bodyText = isObj ? payload.body || '' : payload;
    const msgType = isObj ? payload.messageType || 'TEXT' : 'TEXT';
    const attachUrl = isObj ? payload.attachmentUrl : undefined;

    const res = await apiClient.post<any>(
      `/api/communication/conversations/${conversationId}/messages`,
      {
        message_type: msgType,
        body: bodyText,
        attachment_url: attachUrl,
        content: bodyText,
      }
    );
    const d = res.data?.data ?? res.data;
    return {
      messageId: String(d?.message_id ?? d?.messageId ?? Date.now()),
      conversationId: String(conversationId),
      senderId: Number(d?.sender_account_id ?? d?.senderId ?? 0),
      senderName: 'Bạn',
      content: bodyText,
      messageType: msgType,
      attachmentUrl: attachUrl ? normalizeMediaUrl(attachUrl) : undefined,
      createdAt: d?.sent_at ?? d?.createdAt ?? new Date().toISOString(),
      status: 'sent',
    };
  },

  createConversation: async (targetUserId: number | string, initialMessage?: string): Promise<any> => {
    const res = await apiClient.post<any>('/api/communication/conversations', {
      target_user_id: Number(targetUserId),
    });
    const conv = res.data?.data ?? res.data;
    if (initialMessage && (conv?.conversation_id || conv?.conversationId)) {
      await directMessageApi.sendMessage(conv.conversation_id ?? conv.conversationId, initialMessage);
    }
    return conv;
  },

  deleteMessage: async (conversationId: string | number, messageId: string | number): Promise<void> => {
    try {
      await apiClient.delete(`/api/communication/conversations/${conversationId}/messages/${messageId}`);
    } catch {
      await apiClient.delete(`/api/communication/messages/${messageId}`);
    }
  },

  deleteConversation: async (conversationId: string | number): Promise<void> => {
    await apiClient.delete(`/api/communication/conversations/${conversationId}`);
  },

  getBlockedUsers: async (): Promise<any[]> => {
    const res = await apiClient.get<any>('/api/communication/blocks');
    const data = res.data?.items ?? res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
    return Array.isArray(data) ? data : [];
  },

  blockUser: async (targetUserId: number | string, reason?: string): Promise<any> => {
    const res = await apiClient.post('/api/communication/blocks', {
      target_user_id: Number(targetUserId),
      reason: reason || 'Blocked by user',
    });
    return res.data?.block ?? res.data?.data ?? res.data;
  },

  unblockUser: async (blockId: string | number): Promise<void> => {
    await apiClient.delete(`/api/communication/blocks/${blockId}`);
  },
};

// ─── 5. Support Tickets & Content Reports API (Governance Service) ────────────
function normalizeTicketCategory(raw: string): string {
  const c = (raw || '').trim().toUpperCase();
  if (['ACCOUNT', 'TECHNICAL', 'ACADEMIC', 'CONTENT', 'GENERAL', 'OTHER'].includes(c)) return c;
  if (c.includes('TÀI KHOẢN')) return 'ACCOUNT';
  if (c.includes('KỸ THUẬT')) return 'TECHNICAL';
  if (c.includes('HỌC THUẬT') || c.includes('MÔN')) return 'ACADEMIC';
  return 'GENERAL';
}

export const studentSupportTicketApi = {
  getMyTickets: async (params?: { status?: string; pageNumber?: number; pageSize?: number }): Promise<PagedList<SupportTicketItem>> => {
    const res = await apiClient.get<any>('/api/student/support-tickets', { params });
    const raw = res.data?.data ?? res.data;
    const rawItems = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
    const items: SupportTicketItem[] = rawItems.map((t: any) => ({
      ticketId: Number(t.ticketId ?? t.supportTicketId ?? t.id),
      ticketCode: t.ticketCode ?? `TCK-${t.ticketId ?? t.supportTicketId ?? t.id}`,
      subject: t.subject ?? t.title ?? 'Yêu cầu hỗ trợ',
      category: t.category ?? 'GENERAL',
      priority: t.priority ?? 'MEDIUM',
      status: t.status ?? 'OPEN',
      description: t.description ?? '',
      createdAt: t.createdAt ?? '',
      updatedAt: t.updatedAt ?? t.createdAt ?? '',
      messagesCount: Number(t.replyCount ?? t.messagesCount ?? t.replies?.length ?? 0),
    }));
    return {
      items,
      totalCount: Number(raw?.totalCount ?? items.length),
      pageNumber: Number(raw?.pageNumber ?? params?.pageNumber ?? 1),
      pageSize: Number(raw?.pageSize ?? params?.pageSize ?? 20),
    };
  },

  getTicketById: async (id: number | string): Promise<SupportTicketItem> => {
    const res = await apiClient.get<any>(`/api/student/support-tickets/${id}`);
    const t = res.data?.data ?? res.data;
    const rawReplies = Array.isArray(t.replies) ? t.replies : Array.isArray(t.messages) ? t.messages : [];
    return {
      ticketId: Number(t.ticketId ?? t.supportTicketId ?? t.id ?? id),
      ticketCode: t.ticketCode ?? `TCK-${t.ticketId ?? t.supportTicketId ?? t.id ?? id}`,
      subject: t.subject ?? t.title ?? 'Yêu cầu hỗ trợ',
      category: t.category ?? 'GENERAL',
      priority: t.priority ?? 'MEDIUM',
      status: t.status ?? 'OPEN',
      description: t.description ?? '',
      createdAt: t.createdAt ?? '',
      updatedAt: t.updatedAt ?? t.createdAt ?? '',
      replies: rawReplies.map((r: any, idx: number) => ({
        replyId: r.replyId ?? r.id ?? idx,
        senderType: r.senderType ?? (r.authorStaffId || r.staffId || r.isStaff ? 'STAFF' : 'STUDENT'),
        senderName: r.senderName ?? r.authorName ?? (r.authorStaffId || r.isStaff ? 'FHub Support Staff' : 'Bạn'),
        body: r.body ?? r.message ?? r.content ?? '',
        createdAt: r.createdAt ?? '',
      })),
    };
  },

  createTicket: async (payload: {
    title: string;
    category: string;
    description: string;
    priority?: string;
  }): Promise<SupportTicketItem> => {
    const cleanDesc = (payload.description || '').trim();
    const effectiveDescription =
      cleanDesc.length >= 20
        ? cleanDesc
        : `${cleanDesc} (Yêu cầu hỗ trợ từ sinh viên trên hệ thống FHub)`.trim();
    const res = await apiClient.post<ApiResponse<SupportTicketItem>>('/api/student/support-tickets', {
      subject: payload.title.trim(),
      category: normalizeTicketCategory(payload.category),
      description: effectiveDescription,
      priority: (payload.priority || 'MEDIUM').toUpperCase(),
    });
    return res.data?.data ?? (res.data as unknown as SupportTicketItem);
  },

  addReply: async (id: number | string, message: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>(`/api/student/support-tickets/${id}/replies`, {
      body: message.trim(),
    });
    return res.data?.data ?? res.data;
  },

  updateStatus: async (id: number | string, status: 'OPEN' | 'CLOSED'): Promise<any> => {
    const res = await apiClient.patch<ApiResponse<any>>(`/api/student/support-tickets/${id}/status`, {
      status,
    });
    return res.data?.data ?? res.data;
  },

  reportContent: async (payload: {
    targetType: string;
    targetId: number | string;
    targetTitle?: string;
    reason: string;
    details?: string;
  }): Promise<any> => {
    return studentSupportTicketApi.createTicket({
      title: `[Báo cáo ${payload.targetType} #${payload.targetId}] ${payload.reason}`,
      category: 'ACADEMIC',
      priority: 'HIGH',
      description: `Báo cáo vi phạm nội dung ${payload.targetType} #${payload.targetId}${
        payload.targetTitle ? ` ("${payload.targetTitle}")` : ''
      }. Lý do: ${payload.reason}. Chi tiết: ${payload.details || 'Không có mô tả thêm.'}`,
    });
  },
};

// ─── 6. Profile & Preferences API (Profile Service) ───────────────────────────
export const profileApi = {
  getProfile: async (userId: number | string): Promise<any> => {
    const res = await apiClient.get<any>(`/api/profiles/${userId}`);
    const data = res.data?.data ?? res.data;
    if (data) {
      if (data.avatarUrl) data.avatarUrl = normalizeMediaUrl(data.avatarUrl);
      if (Array.isArray(data.links)) {
        const coverLink = data.links.find((l: any) => (l.platformName || l.PlatformName) === 'COVER_IMAGE');
        if (coverLink && (coverLink.url || coverLink.Url)) {
          data.coverUrl = normalizeMediaUrl(coverLink.url || coverLink.Url);
        }
      }
    }
    return data;
  },

  getMyPreferences: async (): Promise<any> => {
    const res = await apiClient.get<any>('/api/profiles/me/preferences');
    return res.data?.data ?? res.data;
  },

  updatePersonalInfo: async (payload: {
    displayName?: string;
    fullName?: string;
    bio?: string;
    avatarUrl?: string;
    coverUrl?: string;
    links?: any[];
  }): Promise<any> => {
    let links = Array.isArray(payload.links) ? [...payload.links] : [];
    if (payload.coverUrl !== undefined) {
      links = links.filter(
        (l: any) => (l.platformName || l.PlatformName) !== 'COVER_IMAGE'
      );
      if (payload.coverUrl) {
        links.push({
          platformName: 'COVER_IMAGE',
          url: payload.coverUrl,
          displayOrder: 0,
        });
      }
    }
    const res = await apiClient.put<ApiResponse<any>>('/api/profiles/me/personal-info', {
      displayName: payload.displayName || payload.fullName,
      bio: payload.bio,
      avatarUrl: payload.avatarUrl,
      links,
    });
    return res.data?.data ?? res.data;
  },

  updatePrivacySettings: async (payload: {
    profileVisibility: string;
    allowSearchEngineIndexing?: boolean;
    showVoteHistory?: boolean;
    showContributionHistory?: boolean;
  }): Promise<any> => {
    const res = await apiClient.put<ApiResponse<any>>('/api/profiles/me/privacy-settings', payload);
    return res.data?.data ?? res.data;
  },

  updateFeedPreferences: async (feedPreferenceJson: string | object): Promise<any> => {
    const jsonStr =
      typeof feedPreferenceJson === 'string' ? feedPreferenceJson : JSON.stringify(feedPreferenceJson);
    const res = await apiClient.put<ApiResponse<any>>('/api/profiles/me/feed-preferences', {
      feedPreferenceJson: jsonStr,
    });
    return res.data?.data ?? res.data;
  },
};

// ─── 7. Reputation, Badges & Follow API (Go Interaction Service) ──────────────
export const studentReputationApi = {
  getRules: async (): Promise<ReputationRuleDto[]> => {
    const res = await apiClient.get<any>('/api/reputation/rules');
    const data = res.data?.data ?? res.data;
    return Array.isArray(data)
      ? data.map((r: any) => ({
          rule_id: Number(r.rule_id ?? r.id ?? r.ReputationRuleId ?? 0),
          rule_name: r.rule_name ?? r.RuleName ?? r.name ?? r.action_name,
          rule_code: r.rule_code ?? r.RuleCode ?? r.code,
          action_type: r.action_type ?? r.rule_code ?? r.event_type ?? '',
          karma_delta: Number(r.karma_delta ?? r.points_delta ?? r.pointDelta ?? 0),
          daily_cap: Number(r.daily_cap ?? r.daily_limit ?? r.dailyCap ?? 0),
          description: r.description ?? '',
          is_active: r.is_active ?? r.isActive ?? true,
        }))
      : [];
  },

  getAccount: async (userId: number | string): Promise<any> => {
    const res = await apiClient.get<any>(`/api/reputation/accounts/${userId}`);
    return res.data?.data ?? res.data;
  },
};

export const badgeApi = {
  getMyBadges: async (): Promise<UserBadgeDto[]> => {
    const res = await apiClient.get<any>('/api/interactions/me/badges');
    const data = res.data?.data ?? res.data;
    return Array.isArray(data) ? data : [];
  },

  getUserBadges: async (userId: number | string): Promise<UserBadgeDto[]> => {
    const res = await apiClient.get<any>(`/api/users/${userId}/badges`);
    const data = res.data?.data ?? res.data;
    return Array.isArray(data) ? data : [];
  },

  getAllBadges: async (): Promise<BadgeDto[]> => {
    const res = await apiClient.get<any>('/api/badges');
    const data = res.data?.data ?? res.data;
    return Array.isArray(data) ? data : [];
  },
};

export const followApi = {
  followUser: async (targetUserId: number | string): Promise<any> => {
    const res = await apiClient.put(`/api/interactions/users/${targetUserId}/follow`);
    return res.data;
  },

  unfollowUser: async (targetUserId: number | string): Promise<any> => {
    const res = await apiClient.delete(`/api/interactions/users/${targetUserId}/follow`);
    return res.data;
  },

  getFollowStats: async (targetUserId: number | string): Promise<FollowStats> => {
    const res = await apiClient.get<any>(`/api/interactions/users/${targetUserId}/follow-stats`);
    const d = res.data?.data ?? res.data ?? {};
    return {
      user_id: Number(d.user_id ?? targetUserId),
      followers_count: Number(d.followers_count ?? 0),
      following_count: Number(d.following_count ?? 0),
      is_following: Boolean(d.is_following ?? false),
    };
  },
};
