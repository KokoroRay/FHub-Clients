import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  User, 
  Award, 
  BookOpen, 
  ThumbsUp, 
  FileText, 
  Settings, 
  ShieldCheck, 
  CheckCircle2, 
  MessageSquare, 
  Star, 
  ArrowUpRight,
  ExternalLink,
  Tag,
  Clock,
  Sparkles,
  Camera,
  UserPlus,
  UserCheck,
  Loader2,
  X,
  Users,
  HelpCircle,
  CheckCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { useLanguage } from '../../context/LanguageContext';
import { EditProfileModal } from './EditProfileModal';
import { profileApi, badgeApi, voteApi, followApi, directMessageApi, studentReputationApi, FollowStats, FollowUserItem } from '../../services/api/studentApi';
import { questionApi, contentMediaApi, contentModerationApi, QuarantinedItemDto, socialFeedApi, TimelineActivityDto } from '../../services/api/contentApi';
import { apiClient } from '../../services/api/client';
import { normalizeMediaUrl, validateImage, IMAGE_ACCEPT } from '../../utils/mediaUtils';
import { resolveUserMajorName, FPT_CAMPUSES } from '../../utils/taxonomyUtils';
import { extractStudentIdFromEmail } from '../../utils/fptEmailValidator';

// Trang hồ sơ cá nhân / người dùng (thông tin, dòng thời gian, hỏi đáp, huy hiệu, kháng cáo)
export const ProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser, updateUser } = useAuth();
  const { formatDate, formatTime, locale, t } = useLanguage();

  const myStudentCode = (currentUser as any)?.studentCode || currentUser?.studentId || extractStudentIdFromEmail(currentUser?.email) || '';
  const isOwnProfile = Boolean(currentUser) && (!id || id === 'me' || String(id).toUpperCase() === String(currentUser?.id).toUpperCase() || (myStudentCode && String(id).toUpperCase() === String(myStudentCode).toUpperCase()));

  // ID người dùng dạng số đã được phân giải
  const [targetUserId, setTargetUserId] = useState<number>(() => {
    if (isOwnProfile) return Number(currentUser?.id || 1);
    const num = Number(id);
    return !isNaN(num) && num > 0 ? num : 0;
  });

  // State dữ liệu hồ sơ người dùng
  const [profileData, setProfileData] = useState(() => {
    if (isOwnProfile) {
      return {
        fullName: (currentUser as any)?.fullName || (currentUser as any)?.name || 'Sinh viên FHub',
        studentId: myStudentCode,
        email: currentUser?.email || '',
        campus: (currentUser as any)?.campus || 'FPT University',
        campusId: (currentUser as any)?.campusId as number | undefined,
        campusCode: (currentUser as any)?.campusCode as string | undefined,
        community: 'FHub Community',
        major: (currentUser as any)?.major || '',
        majorId: (currentUser as any)?.majorId as number | undefined,
        majorCode: (currentUser as any)?.majorCode as string | undefined,
        specialization: (currentUser as any)?.specialization as string | undefined,
        specializationId: (currentUser as any)?.specializationId as number | undefined,
        specializationCode: (currentUser as any)?.specializationCode as string | undefined,
        role: currentUser?.role || 'Student',
        isExternal: Boolean(currentUser?.isExternal || String(currentUser?.academicStatus || '').toUpperCase() === 'EXTERNAL'),
        status: currentUser?.isExternal ? 'Sinh viên ngoài hệ thống' : 'Sinh viên FPTU',
        memberSince: 'Gần đây',
        bio: 'Chưa có thông tin giới thiệu.',
        detailedBio: '',
        interests: [] as string[],
        avatarUrl: currentUser?.avatarUrl || '',
        coverUrl: (currentUser as any)?.coverUrl || '',
        stats: {
          articlesPublished: 0,
          articlesSubtext: '0 articles',
          studyMaterialsShared: 0,
          materialsSubtext: '0 downloads',
          courseReviewsWritten: 0,
          reviewsSubtext: '0 reviews',
          questionsCount: 0,
          answersCount: 0,
          helpfulVotes: (currentUser as any)?.karma || 0,
          badgesCount: 0,
        }
      };
    }
    return {
      fullName: 'Đang tải...',
      studentId: typeof id === 'string' && isNaN(Number(id)) ? id.toUpperCase() : '',
      email: '',
      campus: 'FPT University',
      campusId: undefined,
      campusCode: undefined,
      community: 'FHub Community',
      major: '',
      majorId: undefined,
      majorCode: undefined,
      specialization: undefined,
      specializationId: undefined,
      specializationCode: undefined,
      role: 'Student',
      isExternal: false,
      status: 'Sinh viên FPTU',
      memberSince: 'Gần đây',
      bio: 'Chưa có thông tin giới thiệu.',
      detailedBio: '',
      interests: [] as string[],
      avatarUrl: '',
      coverUrl: '',
      stats: {
        articlesPublished: 0,
        articlesSubtext: '0 articles',
        studyMaterialsShared: 0,
        materialsSubtext: '0 downloads',
        courseReviewsWritten: 0,
        reviewsSubtext: '0 reviews',
        questionsCount: 0,
        answersCount: 0,
        helpfulVotes: 0,
        badgesCount: 0,
      }
    };
  });

  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);
  const [userBadges, setUserBadges] = useState<any[]>([]);
  const [userVoteHistory, setUserVoteHistory] = useState<any[]>([]);

  // State theo dõi (Follow) và nhắn tin trực tiếp
  const [followStats, setFollowStats] = useState<FollowStats>({
    user_id: 0,
    followers_count: 0,
    following_count: 0,
    is_following: false,
  });
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [isMessageStarting, setIsMessageStarting] = useState(false);

  // State Modal danh sách người theo dõi / đang theo dõi
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [followListItems, setFollowListItems] = useState<any[]>([]);
  const [isFollowListLoading, setIsFollowListLoading] = useState(false);

  // State tải ảnh bìa nhanh và Tab đang chọn
  const [isUploadingQuickCover, setIsUploadingQuickCover] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'questions' | 'answers' | 'badges' | 'votes' | 'quarantine'>('overview');
  const [timelineItems, setTimelineItems] = useState<TimelineActivityDto[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const { onlineUsers, checkOnlineStatus } = useRealtime();

  // Kiểm tra trạng thái trực tuyến của người dùng đang xem
  useEffect(() => {
    if (!targetUserId || targetUserId <= 0) return;
    void checkOnlineStatus([targetUserId]);
  }, [targetUserId, checkOnlineStatus]);

  // Tải dòng thời gian hoạt động khi người dùng mở Tab timeline
  useEffect(() => {
    if (activeTab !== 'timeline' || !targetUserId || targetUserId <= 0) return;
    let active = true;
    setTimelineLoading(true);
    socialFeedApi
      .getUserTimeline(targetUserId, 1, 25)
      .then((res) => {
        if (active) setTimelineItems(res.items || []);
      })
      .catch(() => {
        if (active) setTimelineItems([]);
      })
      .finally(() => {
        if (active) setTimelineLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, targetUserId]);

  // State nội dung tạm giữ (Quarantine) và kháng cáo
  const [quarantinedItems, setQuarantinedItems] = useState<QuarantinedItemDto[]>([]);
  const [quarantineLoading, setQuarantineLoading] = useState(false);
  const [appealModalItem, setAppealModalItem] = useState<QuarantinedItemDto | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  // Tải danh sách nội dung đang bị tạm giữ của cá nhân
  const fetchQuarantine = async () => {
    setQuarantineLoading(true);
    try {
      const items = await contentModerationApi.getMyQuarantinedItems();
      setQuarantinedItems(items || []);
    } catch (err) {
      console.warn('Could not fetch quarantined items:', err);
    } finally {
      setQuarantineLoading(false);
    }
  };

  // Gửi yêu cầu kháng cáo nội dung bị tạm giữ lên BQT
  const handleAppealSubmit = async () => {
    if (!appealModalItem || !appealReason.trim()) return;
    setIsSubmittingAppeal(true);
    try {
      await contentModerationApi.submitAppeal(appealModalItem.targetType, appealModalItem.targetId, appealReason.trim());
      alert(t('Yêu cầu kháng cáo của bạn đã được gửi tới Ban quản trị (Mod và Admin)!'));
      setAppealModalItem(null);
      setAppealReason('');
      fetchQuarantine();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || t('Lỗi khi gửi kháng cáo.'));
    } finally {
      setIsSubmittingAppeal(false);
    }
  };
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // 1. Phân giải ID người dùng mục tiêu và chuẩn hóa URL theo MSSV
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    let isMounted = true;

    if (isOwnProfile) {
      const ownId = Number(currentUser?.id || 1);
      setTargetUserId(ownId);
      if (myStudentCode && (!id || id === 'me' || id === String(currentUser?.id))) {
        navigate(`/profile/${myStudentCode}`, { replace: true });
      }
      return;
    }

    const num = Number(id);
    if (!isNaN(num) && num > 0) {
      setTargetUserId(num);
      // Tra cứu MSSV để thay thế ID dạng số trên URL ngay lập tức
      apiClient.get<any>(`/api/users/${num}`).then(res => {
        if (!isMounted) return;
        const u = res.data?.data || res.data;
        const code = u?.studentCode || extractStudentIdFromEmail(u?.email);
        if (code) {
          navigate(`/profile/${code}`, { replace: true });
        }
      }).catch(() => {
        // Tìm kiếm dự phòng nếu gọi trực tiếp theo ID thất bại
        apiClient.get<any>('/api/users', { params: { search: String(num) } }).then(sRes => {
          if (!isMounted) return;
          const items = sRes.data?.items || sRes.data?.data?.items || [];
          const found = items.find((item: any) => Number(item.userId || item.id) === num);
          const sCode = found?.studentCode || extractStudentIdFromEmail(found?.email);
          if (sCode) {
            navigate(`/profile/${sCode}`, { replace: true });
          }
        }).catch(() => {});
      });
      return;
    }

    // Nếu id là chuỗi MSSV (ví dụ CE181522), phân giải sang ID dạng số
    const resolveByStudentCode = async () => {
      try {
        const cleanQuery = String(id).trim().toUpperCase();
        const res = await apiClient.get<any>('/api/users', { params: { search: cleanQuery } });
        const items = res.data?.items || res.data?.data?.items || (Array.isArray(res.data?.data) ? res.data.data : []);
        if (isMounted && items && items.length > 0) {
          const matched = items.find((u: any) => {
            const uCode = String(u.studentCode || u.student_code || '').toUpperCase();
            const uEmail = String(u.email || '').toUpperCase();
            const uPrefix = uEmail.split('@')[0];
            return uCode === cleanQuery || uPrefix === cleanQuery || uEmail.includes(cleanQuery);
          });
          if (matched) {
            const foundId = Number(matched.userId || matched.id);
            if (foundId > 0) {
              setTargetUserId(foundId);
              return;
            }
          }
        }

        // Dự phòng: kiểm tra profile-service có phân giải được theo MSSV hoặc ID không
        if (id) {
          try {
            const prof = await profileApi.getProfile(id);
            if (prof && (prof.userId || prof.id)) {
              setTargetUserId(Number(prof.userId || prof.id));
              return;
            }
          } catch (_) {}
        }

        // Dự phòng cho các MSSV sinh tự động cũ (ví dụ CE1801215 -> userId 15)
        const legacyMatch = cleanQuery.match(/(?:CE18012|CE|SE)(\d+)$/i);
        if (legacyMatch) {
          const candId = Number(legacyMatch[1]);
          if (candId > 0 && candId < 1000000) {
            try {
              const uRes = await apiClient.get<any>(`/api/users/${candId}`);
              const u = uRes.data?.data || uRes.data;
              if (u && (u.userId || u.id)) {
                setTargetUserId(candId);
                const code = u.studentCode || extractStudentIdFromEmail(u.email);
                if (code) navigate(`/profile/${code}`, { replace: true });
                return;
              }
            } catch (_) {}
          }
        }

        if (isMounted) {
          setProfileData(prev => ({
            ...prev,
            fullName: t('Không tìm thấy người dùng'),
            bio: t('Người dùng không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.'),
          }));
        }
      } catch (err) {
        console.warn('Could not resolve user by student code:', err);
        if (isMounted) {
          setProfileData(prev => ({
            ...prev,
            fullName: t('Không tìm thấy người dùng'),
            bio: t('Người dùng không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.'),
          }));
        }
      }
    };
    resolveByStudentCode();

    return () => { isMounted = false; };
  }, [id, currentUser?.id, isOwnProfile, myStudentCode]);

  // 2. Tải thống kê và trạng thái theo dõi mỗi khi targetUserId thay đổi
  useEffect(() => {
    if (targetUserId <= 0) return;
    let isMounted = true;
    const loadFollowStats = async () => {
      try {
        const [stats, statusRes] = await Promise.allSettled([
          followApi.getFollowStats(targetUserId),
          currentUser && !isOwnProfile ? followApi.getFollowStatus(targetUserId) : Promise.resolve({ is_following: false })
        ]);
        if (isMounted) {
          const s = stats.status === 'fulfilled' ? stats.value : { user_id: targetUserId, followers_count: 0, following_count: 0, is_following: false };
          const isF = statusRes.status === 'fulfilled' ? statusRes.value.is_following : s.is_following;
          setFollowStats({
            ...s,
            is_following: isF,
          });
        }
      } catch (err) {
        console.warn('Could not fetch follow stats:', err);
      }
    };
    loadFollowStats();
    return () => { isMounted = false; };
  }, [targetUserId, isOwnProfile]);

  // 3. Tải danh sách câu hỏi và câu trả lời của người dùng mục tiêu
  useEffect(() => {
    if (targetUserId <= 0) return;
    let isMounted = true;
    const fetchUserQuestions = async () => {
      try {
        const res = await questionApi.getQuestions({
          mine: isOwnProfile ? true : undefined,
          pageSize: 30,
        });
        if (isMounted && res?.items) {
          let list = res.items;
          if (!isOwnProfile) {
            list = list.filter((q: any) => Number(q.authorUserId || q.author?.id) === targetUserId);
          }
          const items = list.map((q: any) => ({
            id: q.questionId,
            course: q.courseCode || (q.courseId ? `COURSE-${q.courseId}` : 'FHub'),
            title: q.title,
            votes: (q.upvoteCount || 0) - (q.downvoteCount || 0),
            answers: q.answerCount || 0,
            isSolved: !!q.bestAnswerId,
            time: q.createdAt ? new Date(q.createdAt).toLocaleDateString() : 'Vừa xong',
          }));
          setQuestions(items);

          // Tải danh sách câu trả lời mẫu cho Tab Câu trả lời
          try {
            const allQ = await questionApi.getQuestions({ pageSize: 30 });
            if (isMounted && allQ?.items) {
              const foundAnswers: any[] = [];
              const sampleQ = allQ.items.slice(0, 10);
              await Promise.allSettled(sampleQ.map(async (q: any) => {
                try {
                  const ansList = await questionApi.getAnswers(q.questionId);
                  if (Array.isArray(ansList)) {
                    ansList.filter((a: any) => Number(a.authorUserId) === targetUserId).forEach((a: any) => {
                      foundAnswers.push({
                        id: String(a.answerId),
                        course: q.courseCode || 'PRN231',
                        questionTitle: q.title,
                        isBestAnswer: !!a.isBestAnswer,
                        excerpt: a.body ? (a.body.length > 150 ? a.body.slice(0, 150) + '...' : a.body) : t('common.academicAnswer', 'Câu trả lời giải đáp'),
                        upvotes: a.upvoteCount || 0,
                        time: a.createdAt || 'Recent',
                      });
                    });
                  }
                } catch {}
              }));
              if (isMounted) setAnswers(foundAnswers);
            }
          } catch {}
        }
      } catch (err) {
        if (isMounted) setQuestions([]);
      }
    };
    fetchUserQuestions();
    return () => { isMounted = false; };
  }, [targetUserId, isOwnProfile]);

  // 4. Tải chi tiết hồ sơ từ profile-service và Identity API
  useEffect(() => {
    if (targetUserId <= 0) return;
    let isMounted = true;
    const fetchProfile = async () => {
      try {
        const isPrivilegedViewer = currentUser?.role === 'Admin' || currentUser?.role === 'Community Moderator';
        const [live, identityRes, roleBadgeRes] = await Promise.allSettled([
          profileApi.getProfile(targetUserId),
          (isOwnProfile || isPrivilegedViewer)
            ? apiClient.get<any>(`/api/users/${targetUserId}`).catch(() => null)
            : Promise.resolve(null),
          profileApi.getUserRoleInfo(targetUserId).catch(() => null)
        ]);

        const profileDataLive = live.status === 'fulfilled' ? live.value : null;
        const identityUser = identityRes.status === 'fulfilled' && identityRes.value ? (identityRes.value.data?.data || identityRes.value.data) : null;
        const roleBadgeInfo = roleBadgeRes.status === 'fulfilled' ? roleBadgeRes.value : null;
        const resolvedIsExternal = Boolean(
          roleBadgeInfo?.isExternal ??
          identityUser?.isExternal ??
          (isOwnProfile ? currentUser?.isExternal : false)
        );
        const resolvedRole = roleBadgeInfo?.role || identityUser?.role || (isOwnProfile ? currentUser?.role : 'Student') || 'Student';

        if (isMounted && (profileDataLive || identityUser)) {
          const resolvedMajor = profileDataLive ? resolveUserMajorName(profileDataLive) : (identityUser?.major || 'Kỹ thuật phần mềm (SE)');
          const resolvedCampus = profileDataLive?.campusCode 
            ? (FPT_CAMPUSES[profileDataLive.campusCode] || `FPT University - ${profileDataLive.campusCode}`)
            : (profileDataLive?.campusId ? (FPT_CAMPUSES[profileDataLive.campusId] || 'FPT University') : (identityUser?.campus || 'FPT University'));

          let cover = '';
          if (profileDataLive?.coverUrl) {
            cover = profileDataLive.coverUrl;
          } else if (profileDataLive?.links && Array.isArray(profileDataLive.links)) {
            const cLink = profileDataLive.links.find((l: any) => (l.platformName || l.PlatformName) === 'COVER_IMAGE');
            if (cLink) cover = cLink.url || cLink.Url || '';
          }

          const studentCode = identityUser?.studentCode || profileDataLive?.studentCode || profileDataLive?.studentId || extractStudentIdFromEmail(identityUser?.email || profileDataLive?.email) || (typeof id === 'string' && isNaN(Number(id)) ? id.toUpperCase() : '');

          if (!isOwnProfile && studentCode && id && !isNaN(Number(id))) {
            navigate(`/profile/${studentCode}`, { replace: true });
          }

          setProfileData(prev => ({
            ...prev,
            fullName: profileDataLive?.displayName || profileDataLive?.fullName || identityUser?.fullName || (isOwnProfile ? currentUser?.fullName : 'Sinh viên FHub') || 'Sinh viên FHub',
            email: isOwnProfile ? (currentUser?.email || profileDataLive?.email || identityUser?.email || '') : (identityUser?.email || profileDataLive?.email || ''),
            bio: (profileDataLive?.bio && profileDataLive.bio !== 'Chưa có thông tin giới thiệu.') ? profileDataLive.bio : 'Chưa có thông tin giới thiệu.',
            avatarUrl: profileDataLive?.avatarUrl || identityUser?.avatarUrl || (isOwnProfile ? currentUser?.avatarUrl || '' : ''),
            coverUrl: cover,
            studentId: studentCode || (isOwnProfile ? myStudentCode : ''),
            role: resolvedRole,
            isExternal: resolvedIsExternal,
            status: resolvedIsExternal ? 'Sinh viên ngoài hệ thống' : 'Sinh viên FPTU',
            major: resolvedMajor || identityUser?.major,
            campus: resolvedCampus || identityUser?.campus,
            campusId: profileDataLive?.campusId,
            campusCode: profileDataLive?.campusCode,
            majorId: profileDataLive?.majorId,
            majorCode: profileDataLive?.majorCode,
            specialization: profileDataLive?.specializationName || profileDataLive?.specialization,
            specializationId: profileDataLive?.specializationId,
            specializationCode: profileDataLive?.specializationCode,
            stats: {
              ...prev.stats,
              helpfulVotes: prev.stats.helpfulVotes || (isOwnProfile ? (currentUser?.karma || 0) : 0),
            }
          }));
        } else if (isMounted && !profileDataLive && !identityUser) {
          setProfileData(prev => ({
            ...prev,
            fullName: t('Không tìm thấy người dùng'),
            bio: t('Người dùng không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.'),
          }));
        }
      } catch (err) {
        console.warn('Could not fetch user profile:', err);
      }
    };

    fetchProfile();
    return () => { isMounted = false; };
  }, [targetUserId, isOwnProfile, currentUser?.id]);

  // 5. Tải danh sách huy hiệu, điểm uy tín và lịch sử vote
  useEffect(() => {
    if (targetUserId <= 0) return;
    let isMounted = true;
    const fetchInteractions = async () => {
      try {
        const [apiBadges, repAcc] = await Promise.all([
          isOwnProfile ? badgeApi.getMyBadges() : badgeApi.getUserBadges(targetUserId),
          studentReputationApi.getAccount(targetUserId).catch(() => null),
        ]);
        if (isMounted && repAcc) {
          const liveKarma = repAcc.reputation_score ?? repAcc.reputationScore ?? repAcc.ReputationScore ?? 0;
          setProfileData(prev => ({
            ...prev,
            stats: {
              ...prev.stats,
              helpfulVotes: liveKarma,
            }
          }));
          if (isOwnProfile && currentUser && liveKarma !== currentUser.karma) {
            updateUser({ karma: liveKarma });
          }
        }
        if (isMounted) {
          if (apiBadges && apiBadges.length > 0) {
            const badgeIcons = ['🏅', '🚀', '📚', '⭐', '🏆', '💡', '🎓'];
            const badgeColors = [
              'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
              'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
              'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
              'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
              'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
            ];
            const mapped = apiBadges.map((b: any, index: number) => ({
              id: b.userBadgeId || b.id || index,
              name: b.name || b.badgeCode,
              description: b.description || 'Thành tích hoạt động học thuật FHub',
              icon: badgeIcons[index % badgeIcons.length],
              earnedDate: b.awardedAt ? new Date(b.awardedAt).toLocaleDateString() : 'Gần đây',
              color: badgeColors[index % badgeColors.length]
            }));
            setUserBadges(mapped);
          } else {
            setUserBadges([]);
          }
        }
      } catch (err) {
        if (isMounted) setUserBadges([]);
      }

      if (isOwnProfile) {
        try {
          const apiVotes = await voteApi.getMyVotes();
          if (isMounted && apiVotes && apiVotes.length > 0) {
            const mappedVotes = apiVotes.map((v: any, index: number) => ({
              id: index,
              type: v.targetType === 'QUESTION' ? 'Câu hỏi' : 'Câu trả lời',
              targetTitle: v.targetTitle || `Bài đăng #${v.targetId}`,
              author: v.authorName || 'Bạn học',
              vote: v.voteValue === 1 ? '+1 Upvote' : '-1 Downvote',
              date: v.createdAt || new Date().toISOString()
            }));
            setUserVoteHistory(mappedVotes);
          }
        } catch {}
      }
    };
    fetchInteractions();
    return () => { isMounted = false; };
  }, [targetUserId, isOwnProfile]);

  // Cập nhật state và AuthContext sau khi lưu chỉnh sửa hồ sơ
  const handleSaveProfile = (updated: any) => {
    setProfileData(prev => ({
      ...prev,
      fullName: updated.fullName,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl || prev.avatarUrl,
      coverUrl: updated.coverUrl ?? prev.coverUrl,
      major: updated.major,
      campus: updated.campus,
      campusId: updated.campusId,
      campusCode: updated.campusCode,
      specialization: updated.specialization,
      specializationId: updated.specializationId,
      interests: updated.interests,
    }));
    updateUser({
      fullName: updated.fullName,
      avatarUrl: updated.avatarUrl,
      ...(updated.coverUrl ? { coverUrl: updated.coverUrl } : {}),
      ...(updated.campus ? { campus: updated.campus } : {}),
      ...(updated.campusId ? { campusId: updated.campusId } : {}),
      ...(updated.major ? { major: updated.major } : {}),
      ...(updated.specializationId ? { specializationId: updated.specializationId } : {}),
    });
  };

  // Xử lý tải lên nhanh ảnh bìa hồ sơ
  const handleQuickCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      validateImage(file, 10);
    } catch (err: any) {
      alert(err?.message || 'Ảnh không hợp lệ.');
      return;
    }
    try {
      setIsUploadingQuickCover(true);
      const res = await contentMediaApi.uploadMedia(file, 'GENERAL');
      const finalUrl = res.publicUrl;
      if (finalUrl) {
        await profileApi.updatePersonalInfo({ coverUrl: finalUrl });
        setProfileData(prev => ({ ...prev, coverUrl: finalUrl }));
        updateUser({ coverUrl: finalUrl } as any);
      }
    } catch (err) {
      console.warn('Failed to upload cover:', err);
      alert(t('Không thể tải ảnh bìa lên. Vui lòng thử lại.'));
    } finally {
      setIsUploadingQuickCover(false);
    }
  };

  // Xử lý theo dõi / bỏ theo dõi người dùng
  const handleToggleFollow = async () => {
    if (isFollowLoading || targetUserId <= 0) return;
    setIsFollowLoading(true);
    try {
      if (followStats.is_following) {
        await followApi.unfollowUser(targetUserId);
        setFollowStats(prev => ({
          ...prev,
          is_following: false,
          followers_count: Math.max(0, prev.followers_count - 1),
        }));
      } else {
        await followApi.followUser(targetUserId);
        setFollowStats(prev => ({
          ...prev,
          is_following: true,
          followers_count: prev.followers_count + 1,
        }));
      }
    } catch (err) {
      console.warn('Failed to toggle follow status:', err);
    } finally {
      setIsFollowLoading(false);
    }
  };

  // Tạo hoặc mở cuộc trò chuyện nhắn tin trực tiếp với người dùng
  const handleStartMessage = async () => {
    if (isMessageStarting || targetUserId <= 0) return;
    setIsMessageStarting(true);
    try {
      const conv = await directMessageApi.createConversation(targetUserId);
      if (conv?.conversation_id) {
        navigate(`/messages?conversationId=${conv.conversation_id}`);
      } else {
        navigate(`/messages?userId=${targetUserId}`);
      }
    } catch (err) {
      navigate(`/messages?userId=${targetUserId}`);
    } finally {
      setIsMessageStarting(false);
    }
  };

  // Mở Modal danh sách người theo dõi / đang theo dõi kèm thông tin hồ sơ
  const openFollowListModal = async (type: 'followers' | 'following') => {
    if (targetUserId <= 0) return;
    setFollowModalType(type);
    setIsFollowListLoading(true);
    try {
      const res = type === 'followers'
        ? await followApi.getFollowers(targetUserId)
        : await followApi.getFollowing(targetUserId);
      const rawItems: FollowUserItem[] = res.items || [];

      // Bổ sung thông tin hồ sơ đầy đủ cho từng người dùng trong danh sách
      const enriched = await Promise.all(
        rawItems.map(async (item) => {
          try {
            const uProf = await profileApi.getProfile(item.user_id);
            const sCode = uProf?.studentCode || extractStudentIdFromEmail(uProf?.email) || `CE${item.user_id}`;
            return {
              ...item,
              fullName: uProf?.displayName || uProf?.fullName || `Sinh viên #${item.user_id}`,
              avatarUrl: uProf?.avatarUrl || '',
              studentId: sCode,
            };
          } catch {
            return {
              ...item,
              fullName: `Sinh viên #${item.user_id}`,
              avatarUrl: '',
              studentId: `CE${item.user_id}`,
            };
          }
        })
      );
      setFollowListItems(enriched);
    } catch (err) {
      console.warn('Failed to load follow list:', err);
      setFollowListItems([]);
    } finally {
      setIsFollowListLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Phần tiêu đề trang và các nút thao tác */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#181C22] dark:text-slate-100">
            {isOwnProfile ? t('profile.myProfileTitle', 'Hồ sơ của tôi') : profileData.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isOwnProfile
              ? t('profile.myProfileSubtitle', 'Xem thông tin cá nhân và hoạt động cộng đồng của bạn.')
              : t('Xem hồ sơ sinh viên và trao đổi học tập.')}
          </p>
        </div>

        {/* Các nút hành động: Chỉnh sửa / Theo dõi / Nhắn tin */}
        <div className="flex items-center gap-2.5">
          {isOwnProfile ? (
            <>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                {t('profile.editProfile', 'Chỉnh sửa hồ sơ')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="p-2 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer"
                title={t('Cài đặt')}
              >
                <Settings className="w-4 h-4" />
              </button>
            </>
          ) : currentUser ? (
            <>
              {/* Nút Theo dõi / Đang theo dõi */}
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={isFollowLoading}
                className={`px-4 py-2 text-xs font-bold rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  followStats.is_following
                    ? 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200 hover:border-rose-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    : 'bg-[#0076D1] hover:bg-blue-700 text-white'
                }`}
              >
                {isFollowLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : followStats.is_following ? (
                  <>
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>{t('Đang theo dõi')}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{t('Theo dõi')}</span>
                  </>
                )}
              </button>

              {/* Nút Nhắn tin - Chỉ hiển thị khi đang theo dõi */}
              {followStats.is_following && (
                <button
                  type="button"
                  onClick={handleStartMessage}
                  disabled={isMessageStarting}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer animate-in fade-in"
                >
                  {isMessageStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                  <span>{t('Nhắn tin')}</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {t('Đăng nhập để tương tác')}
            </button>
          )}
        </div>
      </div>

      {/* Thẻ thông tin hồ sơ chính */}
      <div className="bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-xs overflow-hidden transition-colors">
        {/* Ảnh bìa hồ sơ */}
        <div className="relative w-full h-48 sm:h-64 md:h-72 bg-gradient-to-r from-blue-700 via-sky-600 to-indigo-800 rounded-t-2xl overflow-hidden shadow-inner">
          {profileData.coverUrl ? (
            <img
              src={normalizeMediaUrl(profileData.coverUrl)}
              alt={t('Ảnh bìa')}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white/40">
              <Sparkles className="w-12 h-12 mb-2 stroke-[1.2]" />
              <span className="text-xs font-medium tracking-wider uppercase">{profileData.campus}</span>
            </div>
          )}

          {/* Nút đổi ảnh bìa nhanh (chỉ hiển thị trên hồ sơ cá nhân) */}
          {isOwnProfile && (
            <div className="absolute top-4 right-4 z-20">
              <label
                className="px-3.5 py-1.5 rounded-xl bg-black/60 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md cursor-pointer transition-all flex items-center gap-1.5 shadow-md border border-white/20"
                title={t('Thay đổi ảnh bìa nhanh')}
              >
                {isUploadingQuickCover ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                <span>{t('Đổi ảnh bìa')}</span>
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="hidden"
                  disabled={isUploadingQuickCover}
                  onChange={handleQuickCoverUpload}
                />
              </label>
            </div>
          )}
        </div>

        {/* Nội dung chi tiết hồ sơ: ảnh đại diện nổi lên trên ảnh bìa, tên và thống kê */}
        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            {/* Bên trái: Ảnh đại diện */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-5">
              {/* Ảnh đại diện chồng lên phần ảnh bìa */}
              <div className="relative -mt-16 sm:-mt-20 w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-gradient-to-tr from-[#0076D1] to-sky-400 flex items-center justify-center text-white font-bold text-3xl overflow-hidden shadow-xl ring-4 ring-white dark:ring-[#272727] shrink-0 z-10 bg-white dark:bg-[#272727]">
                {profileData.avatarUrl ? (
                  <img src={normalizeMediaUrl(profileData.avatarUrl)} alt={t("Avatar")} className="w-full h-full object-cover" />
                ) : (
                  profileData.fullName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'FH'
                )}
              </div>

              {/* Thông tin định danh người dùng */}
              <div className="space-y-1 sm:pb-1 pt-2 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
                    {profileData.fullName}
                  </h2>
                  {targetUserId > 0 && onlineUsers[targetUserId] && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Đang trực tuyến
                    </span>
                  )}
                  {profileData.isExternal ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800">
                      {t('Sinh viên ngoài hệ thống')}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                      {t(profileData.role) || profileData.role}
                    </span>
                  )}
                  {profileData.studentId && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800">
                      {profileData.studentId}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                  {profileData.bio === 'Chưa có thông tin giới thiệu.' ? t('Chưa có thông tin giới thiệu.') : profileData.bio}
                </p>

                {/* Thống kê số người theo dõi và đang theo dõi */}
                <div className="flex items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => openFollowListModal('followers')}
                    className="hover:text-[#0076D1] dark:hover:text-blue-400 transition-colors flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <span className="font-bold text-slate-900 dark:text-slate-100">{followStats.followers_count}</span>
                    <span>{t('profile.followers', 'người theo dõi')}</span>
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => openFollowListModal('following')}
                    className="hover:text-[#0076D1] dark:hover:text-blue-400 transition-colors flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <span className="font-bold text-slate-900 dark:text-slate-100">{followStats.following_count}</span>
                    <span>{t('profile.followingCount', 'đang theo dõi')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Lưới thông tin học vụ */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block">{t('EMAIL')}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                {profileData.email || 'Chưa cập nhật'}
              </span>
            </div>
            <div>
              <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block">{t('CỘNG ĐỒNG')}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                {profileData.community}
              </span>
            </div>
            <div>
              <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block">{t('CHUYÊN NGÀNH')}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                {profileData.specialization || profileData.major || 'Kỹ thuật phần mềm (SE)'}
              </span>
            </div>
            <div>
              <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block">{t('CƠ SỞ / TRẠNG THÁI')}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                {profileData.campus}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Thẻ thống kê mức độ tương tác và uy tín */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#272727] p-5 rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">{t('CÂU HỎI ĐÃ ĐẶT')}</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100">{questions.length}</span>
            <span className="text-xs text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400 px-2 py-0.5 rounded-full font-semibold">
              {questions.length} {t('Câu hỏi')}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#272727] p-5 rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">{t('ĐIỂM UY TÍN (KARMA)')}</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100">{profileData.stats.helpfulVotes}</span>
            <span className="text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 px-2 py-0.5 rounded-full font-semibold">
              {profileData.stats.helpfulVotes} {t('điểm')}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#272727] p-5 rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-xs transition-colors">
          <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">{t('HUY HIỆU ĐÃ ĐẠT')}</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100">{userBadges.length}</span>
            <span className="text-xs text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-300 px-2 py-0.5 rounded-full font-semibold">
              {userBadges.length} {t('Huy hiệu')}
            </span>
          </div>
        </div>
      </div>

      {/* Thanh Tab và nội dung chi tiết theo từng Tab */}
      <div className="bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-xs p-6 transition-colors">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 overflow-x-auto">
          {[
            { id: 'overview', label: t('Tổng quan') },
            { id: 'timeline', label: 'Dòng thời gian' },
            { id: 'questions', label: `${t('Câu hỏi')} (${questions.length})` },
            { id: 'answers', label: `${t('Câu trả lời')} (${answers.length})` },
            { id: 'badges', label: `${t('Huy hiệu')} (${userBadges.length})` },
            ...(isOwnProfile ? [
              { id: 'votes', label: t('Lịch sử bình chọn') },
              { id: 'quarantine', label: `${t('Nội dung tạm giữ & Kháng cáo')} (${quarantinedItems.length})` },
            ] : []),
          ].map((tab: any) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-blue-50 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab: Dòng thời gian hoạt động */}
        {activeTab === 'timeline' && (
          <div className="pt-5">
            {timelineLoading ? (
              <div className="flex items-center justify-center py-10 text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                <span className="text-xs">Đang tải dòng thời gian hoạt động...</span>
              </div>
            ) : timelineItems.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                Chưa có hoạt động công khai nào gần đây.
              </div>
            ) : (
              <div className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-700 space-y-5">
                {timelineItems.map((act, idx) => {
                  const linkTo =
                    act.targetType === 'ARTICLE'
                      ? `/articles/${act.targetId}`
                      : act.targetType === 'WORKFLOW'
                      ? `/workflows/${act.targetId}`
                      : `/discussions/${act.parentQuestionId || act.targetId}`;

                  const labelMap: Record<string, string> = {
                    ASKED_QUESTION: 'Đã đặt câu hỏi',
                    ANSWERED_QUESTION: 'Đã trả lời câu hỏi',
                    PUBLISHED_ARTICLE: 'Đã đăng bài viết',
                    PUBLISHED_WORKFLOW: 'Đã chia sẻ quy trình',
                  };

                  return (
                    <div key={`${act.activityType}-${act.targetId}-${idx}`} className="relative">
                      <span className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full bg-orange-500 border-2 border-white dark:border-slate-900" />
                      <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-orange-600 dark:text-orange-400">
                            {labelMap[act.activityType] || act.activityType}
                          </span>
                          <span>{formatDate(act.createdAt)}</span>
                        </div>
                        <Link
                          to={linkTo}
                          className="block text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {act.title}
                        </Link>
                        {act.preview && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{act.preview}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Tổng quan - Giới thiệu, huy hiệu, câu hỏi và câu trả lời gần đây */}
        {activeTab === 'overview' && (
          <div className="pt-5 space-y-6">
            {/* Giới thiệu bản thân */}
            <div>
              <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-2">{t('Giới thiệu bản thân')}</h4>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                {profileData.bio}
              </p>
            </div>

            {/* Thành tựu & Huy hiệu nổi bật */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-purple-600" />
                  <span>{t('Thành tựu & Huy hiệu nổi bật')} ({userBadges.length})</span>
                </h4>
                {userBadges.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('badges')}
                    className="text-xs text-[#0076D1] hover:underline font-semibold cursor-pointer"
                  >
                    {t('Xem tất cả')}
                  </button>
                )}
              </div>
              {userBadges.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400 text-xs">
                  {t('Chưa có huy hiệu nào được ghi nhận. Tích cực tham gia hỏi đáp để nhận huy hiệu học thuật!')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {userBadges.slice(0, 3).map((b) => (
                    <div key={b.id} className={`p-3.5 rounded-xl border flex items-center gap-3 ${b.color}`}>
                      <span className="text-2xl">{b.icon}</span>
                      <div className="min-w-0">
                        <h5 className="text-xs font-bold truncate">{b.name}</h5>
                        <p className="text-[10px] opacity-80 truncate">{b.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Câu hỏi đã đóng góp gần đây */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>{t('Câu hỏi đã đăng')} ({questions.length})</span>
                </h4>
                {questions.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('questions')}
                    className="text-xs text-[#0076D1] hover:underline font-semibold cursor-pointer"
                  >
                    {t('Xem tất cả')}
                  </button>
                )}
              </div>
              {questions.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400 text-xs">
                  {t('Chưa đăng câu hỏi học tập nào.')}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {questions.slice(0, 3).map((q) => (
                    <div key={q.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-400 shrink-0">
                          #{q.course}
                        </span>
                        <Link
                          to={`/discussions/${q.id}`}
                          className="text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-[#0076D1] dark:hover:text-blue-400 truncate"
                        >
                          {q.title}
                        </Link>
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0 flex items-center gap-2">
                        <span>{q.votes} votes</span>
                        <span>•</span>
                        <span>{q.answers} trả lời</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Câu trả lời đã đóng góp gần đây */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>{t('Đóng góp câu trả lời')} ({answers.length})</span>
                </h4>
                {answers.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('answers')}
                    className="text-xs text-[#0076D1] hover:underline font-semibold cursor-pointer"
                  >
                    {t('Xem tất cả')}
                  </button>
                )}
              </div>
              {answers.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-slate-400 text-xs">
                  {t('Chưa đóng góp câu trả lời nào cho cộng đồng.')}
                </div>
              ) : (
                <div className="space-y-2">
                  {answers.slice(0, 2).map((a) => (
                    <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {a.questionTitle}
                        </span>
                        <span className="text-[10px] text-emerald-600 font-bold shrink-0">
                          +{a.upvotes} upvotes
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{a.excerpt}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Danh sách câu hỏi */}
        {activeTab === 'questions' && (
          <div className="pt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {questions.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">{t('Chưa có câu hỏi nào.')}</div>
            ) : (
              questions.map((q) => (
                <div key={q.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-400">
                      #{q.course}
                    </span>
                    <Link
                      to={`/discussions/${q.id}`}
                      className="block text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-[#0076D1] dark:hover:text-blue-400 transition-colors truncate"
                    >
                      {q.title}
                    </Link>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
                    <span>{q.votes} votes</span>
                    <span>{q.answers} replies</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Danh sách câu trả lời */}
        {activeTab === 'answers' && (
          <div className="pt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {answers.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">{t('Chưa có câu trả lời nào.')}</div>
            ) : (
              answers.map((a) => (
                <div key={a.id} className="py-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-[#0076D1]">
                      #{a.course}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                      {a.questionTitle}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2">{a.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 4: Danh sách huy hiệu */}
        {activeTab === 'badges' && (
          <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {userBadges.length === 0 ? (
              <div className="col-span-full text-center py-8 text-slate-400 text-xs">{t('Chưa có huy hiệu nào.')}</div>
            ) : (
              userBadges.map((b) => (
                <div key={b.id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center gap-3">
                  <span className="text-2xl">{b.icon}</span>
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{b.name}</h5>
                    <p className="text-[10px] text-slate-400 truncate">{b.description}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 6: Nội dung tạm giữ & Kháng cáo (Chỉ hiển thị trên hồ sơ cá nhân) */}
        {activeTab === 'quarantine' && isOwnProfile && (
          <div className="pt-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  {t('Danh sách bài viết bị tạm giữ (Quarantine / Blacklist)')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Các bài viết vi phạm tiêu chuẩn cộng đồng được lưu trữ tạm thời trong 3 ngày để bạn gửi kháng cáo.')}
                </p>
              </div>
              <button
                type="button"
                onClick={fetchQuarantine}
                disabled={quarantineLoading}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold rounded-lg cursor-pointer"
              >
                {t('Làm mới')}
              </button>
            </div>

            {quarantinedItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {t('Không có nội dung nào bị tạm giữ hoặc cần kháng cáo. Tài khoản của bạn tuân thủ tốt tiêu chuẩn cộng đồng!')}
              </div>
            ) : (
              <div className="space-y-3">
                {quarantinedItems.map((item) => (
                  <div
                    key={item.contentModerationId}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.status === 'APPEAL_PENDING'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : item.status === 'PENDING_REVIEW'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        }`}>
                          {item.status === 'APPEAL_PENDING'
                            ? 'KHÁNG CÁO ĐANG CHỜ DUYỆT'
                            : item.status === 'PENDING_REVIEW'
                            ? 'BQT ĐANG XEM XÉT'
                            : 'BỊ TẠM GIỮ (QUARANTINED)'}
                        </span>
                        <span className="font-mono text-slate-400">{item.targetType} #{item.targetId}</span>
                        <span className="font-bold text-rose-600">Từ chối: {item.rejectCount}/3 (Xóa vĩnh viễn ở lần 3)</span>
                      </div>

                      {item.remainingHours > 0 ? (
                        <span className="text-amber-600 font-bold bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded">
                          Còn {item.remainingHours} giờ để kháng cáo
                        </span>
                      ) : (
                        <span className="text-slate-400 font-bold">Đã hết hạn 3 ngày</span>
                      )}
                    </div>

                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{item.targetTitle}</h4>
                    {item.targetContentExcerpt && (
                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2 font-mono text-[11px] bg-white dark:bg-slate-800 p-2 rounded border border-slate-200/60 dark:border-slate-700">
                        {item.targetContentExcerpt}
                      </p>
                    )}

                    <div className="p-2 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 rounded border border-rose-200 dark:border-rose-900/40">
                      <span className="font-bold">Lý do vi phạm:</span> {item.violationReason || 'Nội dung chứa từ ngữ hoặc hình ảnh không phù hợp.'}
                    </div>

                    {item.appealReason && (
                      <div className="p-2 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 rounded border border-blue-200 dark:border-blue-900/40">
                        <span className="font-bold">Lý do kháng cáo bạn đã gửi:</span> "{item.appealReason}"
                      </div>
                    )}

                    <div className="flex items-center justify-end pt-1">
                      {item.status === 'REJECTED_QUARANTINED' && item.remainingHours > 0 && item.rejectCount < 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAppealModalItem(item);
                            setAppealReason('');
                          }}
                          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
                        >
                          {t('Gửi kháng cáo (Appeal)')}
                        </button>
                      )}
                      {item.status === 'APPEAL_PENDING' && (
                        <span className="text-blue-600 font-semibold italic">
                          Ban quản trị (Mod và Admin) đang xem xét kháng cáo của bạn...
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal gửi yêu cầu kháng cáo */}
        {appealModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('Gửi kháng cáo bài viết')}
                </h3>
                <p className="text-slate-500 mt-1">
                  Bài viết: <span className="font-bold text-slate-800 dark:text-slate-200">{appealModalItem.targetTitle}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">
                  {t('Lý do kháng cáo / Giải trình (Bắt buộc)')}
                </label>
                <textarea
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder={t('Vui lòng giải thích rõ ràng lý do bạn cho rằng bài viết không vi phạm tiêu chuẩn cộng đồng...')}
                  rows={4}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmittingAppeal}
                  onClick={() => setAppealModalItem(null)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-bold cursor-pointer"
                >
                  {t('Hủy')}
                </button>
                <button
                  type="button"
                  disabled={isSubmittingAppeal || !appealReason.trim()}
                  onClick={handleAppealSubmit}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {isSubmittingAppeal ? t('Đang gửi...') : t('Xác nhận gửi')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Lịch sử bình chọn (Chỉ hiển thị trên hồ sơ cá nhân) */}
        {activeTab === 'votes' && isOwnProfile && (
          <div className="pt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {userVoteHistory.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">{t('Chưa có lượt bình chọn nào.')}</div>
            ) : (
              userVoteHistory.map((v) => (
                <div key={v.id} className="py-3 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{v.targetTitle}</span>
                  <span className="text-xs font-bold text-emerald-600">{v.vote}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Modal danh sách người theo dõi / đang theo dõi */}
      {followModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-slate-100">
                <Users className="w-4 h-4 text-[#0076D1]" />
                <span>
                  {followModalType === 'followers' ? t('Danh sách người theo dõi') : t('Danh sách đang theo dõi')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFollowModalType(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2">
              {isFollowListLoading ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0076D1]" />
                  <span>{t('Đang tải danh sách...')}</span>
                </div>
              ) : followListItems.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  {followModalType === 'followers'
                    ? t('Chưa có người nào theo dõi.')
                    : t('Chưa theo dõi người nào.')}
                </div>
              ) : (
                followListItems.map((item) => (
                  <Link
                    key={item.user_id}
                    to={`/profile/${item.studentId || item.user_id}`}
                    onClick={() => setFollowModalType(null)}
                    className="p-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border border-blue-100 dark:border-blue-900">
                        {item.avatarUrl ? (
                          <img src={normalizeMediaUrl(item.avatarUrl)} alt={item.fullName} className="w-full h-full object-cover" />
                        ) : (
                          item.fullName.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0076D1] transition-colors truncate">
                          {item.fullName}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {item.studentId}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0076D1] transition-colors shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal chỉnh sửa hồ sơ (Chỉ hiển thị trên hồ sơ cá nhân) */}
      {isOwnProfile && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          initialData={{
            fullName: profileData.fullName,
            email: profileData.email,
            bio: profileData.bio,
            avatarUrl: profileData.avatarUrl,
            coverUrl: profileData.coverUrl,
            campus: profileData.campus,
            campusId: profileData.campusId,
            campusCode: profileData.campusCode,
            major: profileData.major,
            majorId: profileData.majorId,
            majorCode: profileData.majorCode,
            specialization: profileData.specialization,
            specializationId: profileData.specializationId,
            specializationCode: profileData.specializationCode,
            interests: profileData.interests,
          }}
          onSaveSuccess={handleSaveProfile}
        />
      )}
    </div>
  );
};
