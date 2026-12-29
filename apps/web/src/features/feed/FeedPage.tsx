import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileCode,
  GraduationCap,
  Sparkles,
  HelpCircle,
  Plus,
  MessageSquare,
  Bookmark,
  ChevronUp,
  ChevronDown,
  ArrowRight,
  Loader2,
  CheckCircle2,
  BookOpen,
  Award,
  Layers,
  LifeBuoy,
  Share2,
  Heart,
  Clock,
  Check,
  Trash2,
  Compass,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../services/api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtime } from '../../context/RealtimeContext';
import { questionApi, articleApi, workflowApi, socialFeedApi } from '../../services/api/contentApi';
import { profileApi, voteApi, bookmarkApi, notificationApi, followApi } from '../../services/api/studentApi';
import { AskQuestionModal } from '../discussions/AskQuestionModal';
import { ContentActionMenu } from '../../components/common/ContentActionMenu';
import { SocialShareModal } from '../../components/common/SocialShareModal';
import { UserHoverCard } from '../../components/common/UserHoverCard';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { resolveUserMajorName } from '../../utils/taxonomyUtils';
import { extractStudentIdFromEmail, formatDisplayDate, calculateReadingTime, isUserAlumni } from '../../utils/fptEmailValidator';
import { getFeedVisibilitySettings, FEED_VISIBILITY_EVENT, FeedVisibilitySettings } from '../../utils/feedVisibility';

// Component hiển thị ảnh bìa bài viết trên bảng tin (tự ẩn nếu ảnh lỗi)
const ArticleFeedCover: React.FC<{ url: string; title: string; onClick: () => void }> = ({ url, title, onClick }) => {
  const [hasError, setHasError] = useState(false);
  if (hasError || !url) return null;
  return (
    <div className="pt-1 max-w-md">
      <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
        <img
          src={normalizeMediaUrl(url)}
          alt={title}
          className="w-full h-full object-cover hover:scale-105 transition-transform cursor-pointer"
          onClick={onClick}
          onError={() => setHasError(true)}
        />
      </div>
    </div>
  );
};

// Hàm tách danh sách URL ảnh và lọc văn bản thuần từ nội dung Markdown
const parseBodyMedia = (rawBody: string = '') => {
  if (!rawBody) return { cleanText: '', mediaUrls: [] };
  const mediaUrls: string[] = [];
  const imgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let match;
  while ((match = imgRegex.exec(rawBody)) !== null) {
    if (match[2]) {
      mediaUrls.push(match[2].trim());
    }
  }
  const cleanText = rawBody.replace(imgRegex, '').replace(/\s+/g, ' ').trim();
  return { cleanText, mediaUrls };
};

// Bộ đệm lưu hồ sơ tác giả trong bộ nhớ để tránh gọi trùng API khi chuyển tab
const globalAuthorProfileCache: Record<number, { fullName: string; avatarUrl?: string }> = {};

// Loại nội dung hỗ trợ lọc trên bảng tin tổng hợp
export type FeedContentType = 'ALL' | 'QUESTION' | 'ARTICLE' | 'WORKFLOW';

// Cấu trúc dữ liệu thống nhất cho mỗi mục hiển thị trên bảng tin (Hỏi đáp, Bài viết, Quy trình)
export interface UnifiedFeedItem {
  type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW';
  id: string; // Ví dụ: "q-12", "art-34", "wf-56"
  numericId: number;
  title: string;
  summary: string;
  createdAt: string;
  authorUserId?: number;
  authorDisplayName?: string;
  authorAvatarUrl?: string;
  isAnonymous?: boolean;
  isAlumni?: boolean;
  courseId?: number;
  courseCode?: string;
  status: string;
  isPinned?: boolean;
  // Thuộc tính riêng cho Câu hỏi
  answerCount?: number;
  upvoteCount?: number;
  downvoteCount?: number;
  mediaUrls?: string[];
  // Thuộc tính riêng cho Bài viết
  coverImageUrl?: string;
  readTimeMinutes?: number;
  tags?: string[];
  // Thuộc tính riêng cho Quy trình
  stepCount?: number;
}

// Trang bảng tin tổng hợp (Feed) hiển thị câu hỏi, bài viết và quy trình học tập
export const FeedPage: React.FC = () => {
  const { currentUser, currentCampus } = useAuth();
  const { t, locale } = useLanguage();
  const { on } = useRealtime();
  const navigate = useNavigate();

  // State bộ lọc nguồn nội dung và chế độ sắp xếp bảng tin
  const [contentTypeFilter, setContentTypeFilter] = useState<FeedContentType>('ALL');
  const [feedSort, setFeedSort] = useState<'forYou' | 'following' | 'trending' | 'newest' | 'votes' | 'unanswered'>('forYou');
  const [openDropdown, setOpenDropdown] = useState<'type' | 'sort' | null>(null);
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const [feedVisibility, setFeedVisibility] = useState<FeedVisibilitySettings>(getFeedVisibilitySettings);
  const { onlineUsers, checkOnlineStatus } = useRealtime();

  useEffect(() => {
    const syncVisibility = () => setFeedVisibility(getFeedVisibilitySettings());
    window.addEventListener(FEED_VISIBILITY_EVENT, syncVisibility);
    window.addEventListener('storage', syncVisibility);
    return () => {
      window.removeEventListener(FEED_VISIBILITY_EVENT, syncVisibility);
      window.removeEventListener('storage', syncVisibility);
    };
  }, []);

  useEffect(() => {
    if (!openDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdown]);

  // State danh sách mục bảng tin và phân trang (Pagination)
  const [feedItems, setFeedItems] = useState<UnifiedFeedItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);

  // State điều khiển Modal đặt câu hỏi, chia sẻ và xác nhận xóa
  const [isAskModalOpen, setIsAskModalOpen] = useState<boolean>(false);
  const [shareModalData, setShareModalData] = useState<{ isOpen: boolean; title: string; url: string; description?: string } | null>(null);
  const [deletingItem, setDeletingItem] = useState<{ id: string; numericId: number; title: string; type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW' } | null>(null);

  // Bộ đệm hồ sơ tác giả (id -> { fullName, avatarUrl })
  const [authorProfiles, setAuthorProfiles] = useState<Record<number, { fullName: string; avatarUrl?: string }>>(() => ({ ...globalAuthorProfileCache }));

  // State cục bộ lưu trạng thái bình chọn (vote) và đánh dấu lưu (bookmark)
  const [votes, setVotes] = useState<Record<string, { count: number; userVote: 'UP' | 'DOWN' | null }>>({});
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarkMap, setBookmarkMap] = useState<Map<string, number | string>>(new Map());

  // Ref phần tử đánh dấu cuối danh sách phục vụ cuộn vô hạn (Infinite Scroll)
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Thông tin hiển thị theo mã cơ sở (Campus)
  const campusMap: Record<string, { shortName: string; fullName: string; address?: string }> = {
    ALL: { shortName: 'Global', fullName: 'FPT University - Toàn hệ thống (Global)', address: 'Tất cả các phân hiệu FPT trên toàn quốc' },
    GLOBAL: { shortName: 'Global', fullName: 'FPT University - Toàn hệ thống (Global)', address: 'Tất cả các phân hiệu FPT trên toàn quốc' },
    HL: { shortName: 'Hòa Lạc', fullName: 'FPT University - Hòa Lạc (Hà Nội)', address: 'Khu CNC Hòa Lạc, Km 29 Đại lộ Thăng Long, H. Thạch Thất, Hà Nội' },
    HN: { shortName: 'Hòa Lạc', fullName: 'FPT University - Hòa Lạc (Hà Nội)', address: 'Khu CNC Hòa Lạc, Km 29 Đại lộ Thăng Long, H. Thạch Thất, Hà Nội' },
    HCM: { shortName: 'TP. Hồ Chí Minh', fullName: 'FPT University - TP. Hồ Chí Minh', address: 'Lô E2a-7, Đường D1 Khu Công nghệ cao, P. Long Thạnh Mỹ, TP. Thủ Đức, TP. HCM' },
    DN: { shortName: 'Đà Nẵng', fullName: 'FPT University - Đà Nẵng', address: 'Khu đô thị công nghệ FPT Đà Nẵng, P. Hòa Hải, Q. Ngũ Hành Sơn, TP. Đà Nẵng' },
    CT: { shortName: 'Cần Thơ', fullName: 'FPT University - Cần Thơ', address: 'Số 600 đường Nguyễn Văn Cừ (nối dài), P. An Bình, Q. Ninh Kiều, TP. Cần Thơ' },
    QN: { shortName: 'Quy Nhơn', fullName: 'FPT University - Quy Nhơn', address: 'Khu đô thị An Phú Thịnh, P. Nhơn Bình & Đống Đa, TP. Quy Nhơn, Tỉnh Bình Định' },
  };

  const campusInfo = campusMap[currentCampus || 'ALL'] || campusMap.ALL;
  const studentName = currentUser?.fullName || t('common.student', 'Sinh viên FHub');
  const studentInitials = studentName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'SV';
  const currentUserMajor = resolveUserMajorName(currentUser);
  const studentIdDisplay = currentUser?.studentId || extractStudentIdFromEmail(currentUser?.email) || '';

  // Tải và hợp nhất dữ liệu bảng tin từ 3 nguồn API (Câu hỏi, Bài viết, Quy trình)
  const loadFeed = async (targetPage: number = 1, append: boolean = false) => {
    try {
      if (targetPage === 1) setLoading(true);
      else setLoadingMore(true);

      const newUnifiedItems: UnifiedFeedItem[] = [];
      let sourceHadMore = false;

      if (feedSort === 'trending' && targetPage === 1) {
        const trendingItems = await socialFeedApi.getTrending(20);
        trendingItems.forEach((tItem) => {
          newUnifiedItems.push({
            type: tItem.type,
            id: tItem.id,
            numericId: tItem.numericId,
            title: tItem.title,
            summary: tItem.summary,
            createdAt: tItem.createdAt,
            authorUserId: tItem.authorUserId,
            courseId: tItem.courseId,
            status: tItem.status,
            isAnonymous: tItem.isAnonymous,
            isPinned: tItem.isPinned,
            answerCount: tItem.answerCount,
            coverImageUrl: tItem.coverImageUrl ? normalizeMediaUrl(tItem.coverImageUrl) : undefined,
          });
        });
      } else if (feedSort === 'following') {
        const myId = Number(currentUser?.id || 0);
        const followingRes = myId > 0 ? await followApi.getFollowing(myId, 1, 100) : { items: [] };
        const authorUserIds = (followingRes?.items || [])
          .map((u: any) => Number(u.user_id || u.userId))
          .filter((id: number) => id > 0);
        const res = await socialFeedApi.getFollowing({
          authorUserIds,
          courseIds: [],
          page: targetPage,
          pageSize: 15,
        });
        sourceHadMore = (res.items?.length || 0) >= 15;
        (res.items || []).forEach((fItem) => {
          newUnifiedItems.push({
            type: fItem.type,
            id: fItem.id,
            numericId: fItem.numericId,
            title: fItem.title,
            summary: fItem.summary,
            createdAt: fItem.createdAt,
            authorUserId: fItem.authorUserId,
            courseId: fItem.courseId,
            status: fItem.status,
            isAnonymous: fItem.isAnonymous,
            isPinned: fItem.isPinned,
            answerCount: fItem.answerCount,
            coverImageUrl: fItem.coverImageUrl ? normalizeMediaUrl(fItem.coverImageUrl) : undefined,
          });
        });
      } else {
        const fetchQuestions = contentTypeFilter === 'ALL' || contentTypeFilter === 'QUESTION';
        const fetchArticles = contentTypeFilter === 'ALL' || contentTypeFilter === 'ARTICLE';
        const fetchWorkflows = contentTypeFilter === 'ALL' || contentTypeFilter === 'WORKFLOW';

        const qPageSize = contentTypeFilter === 'QUESTION' ? 12 : 6;
        const aPageSize = contentTypeFilter === 'ARTICLE' ? 12 : 4;
        const wPageSize = contentTypeFilter === 'WORKFLOW' ? 12 : 4;

        const qParams: any = {
          pageNumber: targetPage,
          pageSize: qPageSize,
          sortBy: feedSort === 'votes' ? 'views' : 'newest',
        };

        const [questionsRes, articlesRes, workflowsRes] = await Promise.allSettled([
          fetchQuestions ? questionApi.getQuestions(qParams) : Promise.resolve({ items: [] }),
          fetchArticles ? articleApi.getArticles({ pageNumber: targetPage, pageSize: aPageSize, status: 'PUBLISHED' }) : Promise.resolve({ items: [] }),
          fetchWorkflows ? workflowApi.getWorkflows({ pageNumber: targetPage, pageSize: wPageSize, status: 'PUBLISHED' }) : Promise.resolve({ items: [] }),
        ]);

      // 1. Xử lý và chuẩn hóa danh sách Câu hỏi
      if (questionsRes.status === 'fulfilled' && questionsRes.value?.items) {
        let qItems = questionsRes.value.items.filter((q: any) =>
          q.status === 'OPEN' || q.status === 'RESOLVED' || q.status === 'CLOSED'
        );
        if (feedSort === 'unanswered') {
          qItems = qItems.filter((q: any) => (q.answerCount || 0) === 0);
        }
        if (questionsRes.value.items.length >= qPageSize) sourceHadMore = true;

        qItems.forEach((q: any) => {
          const numId = Number(String(q.questionId || q.id).replace(/\D/g, ''));
          const { cleanText, mediaUrls } = parseBodyMedia(q.body || q.content || '');
          newUnifiedItems.push({
            type: 'QUESTION',
            id: `q-${numId || q.questionId || q.id}`,
            numericId: numId || q.questionId || q.id,
            title: q.title,
            summary: cleanText,
            createdAt: q.createdAt || new Date().toISOString(),
            authorUserId: q.authorUserId || q.author?.id,
            authorDisplayName: q.authorDisplayName || q.author?.fullName || q.author?.name,
            authorAvatarUrl: q.authorAvatarUrl || q.author?.avatarUrl,
            isAnonymous: Boolean(q.isAnonymous),
            courseId: q.courseId,
            courseCode: q.courseCode,
            status: q.status,
            isPinned: Boolean(q.isPinned),
            answerCount: q.answerCount || 0,
            upvoteCount: q.upvoteCount || 0,
            downvoteCount: q.downvoteCount || 0,
            mediaUrls,
            isAlumni: Boolean(
              q.isAlumni ||
              (q.author && q.author.role === 'Alumni') ||
              isUserAlumni(q.authorDisplayName || q.author?.fullName || q.author?.studentCode)
            ),
          });
        });
      }

      // 2. Xử lý và chuẩn hóa danh sách Bài viết
      if (articlesRes.status === 'fulfilled' && articlesRes.value?.items) {
        const aItems = articlesRes.value.items.filter((a: any) =>
          !a.status || a.status === 'PUBLISHED'
        );
        if (articlesRes.value.items.length >= aPageSize) sourceHadMore = true;

        aItems.forEach((a: any) => {
          const numId = Number(String(a.articleId || a.id).replace(/\D/g, ''));
          newUnifiedItems.push({
            type: 'ARTICLE',
            id: `art-${numId || a.articleId || a.id}`,
            numericId: numId || a.articleId || a.id,
            title: a.title,
            summary: a.summary || a.title,
            createdAt: a.createdAt || a.publishedAt || new Date().toISOString(),
            authorUserId: a.authorUserId,
            authorDisplayName: (a as any).authorDisplayName || (a as any).authorName,
            authorAvatarUrl: (a as any).authorAvatarUrl,
            coverImageUrl: a.coverImageUrl ? normalizeMediaUrl(a.coverImageUrl) : undefined,
            status: a.status || 'PUBLISHED',
            isPinned: false,
            upvoteCount: (a as any).upvoteCount ?? (a as any).likeCount ?? 0,
            downvoteCount: (a as any).downvoteCount ?? 0,
            isAlumni: Boolean(
              a.isAlumni ||
              (a as any).authorRole === 'Alumni' ||
              isUserAlumni((a as any).authorDisplayName || (a as any).authorName) ||
              isUserAlumni({ email: (a as any).authorEmail, studentId: (a as any).authorStudentId })
            ),
            readTimeMinutes: calculateReadingTime(a.summary, a.summary, a.title),
          });
        });
      }

      // 3. Xử lý và chuẩn hóa danh sách Quy trình
      if (workflowsRes.status === 'fulfilled' && workflowsRes.value?.items) {
        const wItems = workflowsRes.value.items.filter((w: any) =>
          !w.status || w.status === 'PUBLISHED'
        );
        if (workflowsRes.value.items.length >= wPageSize) sourceHadMore = true;

        wItems.forEach((w: any) => {
          const numId = Number(String(w.workflowId || w.id).replace(/\D/g, ''));
          newUnifiedItems.push({
            type: 'WORKFLOW',
            id: `wf-${numId || w.workflowId || w.id}`,
            numericId: numId || w.workflowId || w.id,
            title: w.title,
            summary: w.summary || 'Quy trình học tập và chia sẻ kinh nghiệm thực tế.',
            createdAt: w.createdAt || new Date().toISOString(),
            authorUserId: w.authorUserId,
            courseId: w.courseId,
            status: w.status || 'PUBLISHED',
            isPinned: Boolean(w.isPinned),
            stepCount: w.stepCount || 1,
          });
        });
      }

      // Sắp xếp danh sách tổng hợp theo tiêu chí đang chọn (ghim luôn lên đầu)
      newUnifiedItems.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (feedSort === 'votes') {
          const scoreA = ((a.upvoteCount || 0) - (a.downvoteCount || 0)) + (a.answerCount || 0);
          const scoreB = ((b.upvoteCount || 0) - (b.downvoteCount || 0)) + (b.answerCount || 0);
          return scoreB - scoreA;
        }
        if (feedSort === 'forYou') {
          const scoreA = (a.answerCount || 0) * 3 + new Date(a.createdAt).getTime() / 1e11;
          const scoreB = (b.answerCount || 0) * 3 + new Date(b.createdAt).getTime() / 1e11;
          return scoreB - scoreA;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      }

      const authorIdsForPresence = newUnifiedItems
        .filter((i) => !i.isAnonymous && i.authorUserId && i.authorUserId > 0)
        .map((i) => Number(i.authorUserId));
      if (authorIdsForPresence.length > 0) {
        void checkOnlineStatus(authorIdsForPresence);
      }

      if (append) {
        setFeedItems((prev) => {
          const existingIds = new Set(prev.map((i) => i.id));
          const filteredNew = newUnifiedItems.filter((i) => !existingIds.has(i.id));
          return [...prev, ...filteredNew];
        });
      } else {
        setFeedItems(newUnifiedItems);
      }

      setHasMore(sourceHadMore && newUnifiedItems.length > 0);
      setPage(targetPage);

      // Khởi tạo state bình chọn mặc định cho các mục vừa tải
      const newVotes: Record<string, { count: number; userVote: 'UP' | 'DOWN' | null }> = {};
      newUnifiedItems.forEach((item) => {
        const fallbackCount = (item.upvoteCount || 0) - (item.downvoteCount || 0);
        newVotes[item.id] = { count: fallbackCount, userVote: null };
      });
      setVotes((prev) => ({ ...prev, ...newVotes }));

      // Tải bất đồng bộ hồ sơ các tác giả chưa có trong bộ đệm
      const missingAuthorIds = Array.from(
        new Set(
          newUnifiedItems
            .filter((item) => !item.isAnonymous && item.authorUserId && item.authorUserId !== Number(currentUser?.id))
            .map((item) => Number(item.authorUserId))
        )
      ).filter((id) => !globalAuthorProfileCache[id]);

      if (missingAuthorIds.length > 0) {
        Promise.all([
          Promise.allSettled(missingAuthorIds.map((id) => profileApi.getProfile(id))),
          Promise.allSettled(missingAuthorIds.map((id) => profileApi.getUserRoleInfo(id))),
        ])
          .then(([profileResults, roleResults]) => {
            const mappedProfiles: Record<number, { fullName: string; avatarUrl?: string; role?: string; isExternal?: boolean }> = {};
            missingAuthorIds.forEach((authorId, idx) => {
              const pRes = profileResults[idx];
              const rRes = roleResults[idx];
              const val = pRes?.status === 'fulfilled' ? pRes.value : null;
              const roleInfo = rRes?.status === 'fulfilled' ? rRes.value : null;
              if (val || roleInfo) {
                const prof = {
                  fullName: val?.displayName || val?.fullName || '',
                  avatarUrl: val?.avatarUrl || '',
                  role: roleInfo?.role,
                  isExternal: Boolean(roleInfo?.isExternal),
                };
                globalAuthorProfileCache[authorId] = prof;
                mappedProfiles[authorId] = prof;
              }
            });
            if (Object.keys(mappedProfiles).length > 0) {
              setAuthorProfiles((prev) => ({ ...prev, ...mappedProfiles }));
            }
          })
          .catch(() => {});
      }

      // Đồng bộ điểm bình chọn thực tế và lựa chọn của người dùng từ API
      if (newUnifiedItems.length > 0) {
        Promise.allSettled(
          newUnifiedItems
            .filter((item) => item.numericId > 0)
            .map(async (item) => {
              const stats = await voteApi.getStats(item.type, item.numericId);
              return { itemId: item.id, stats };
            })
        )
          .then((results) => {
            const nextVoteMap: Record<string, { count: number; userVote: 'UP' | 'DOWN' | null }> = {};
            results.forEach((res) => {
              if (res.status === 'fulfilled' && res.value?.stats) {
                const { itemId, stats } = res.value;
                nextVoteMap[itemId] = {
                  count: stats.score ?? 0,
                  userVote: stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null,
                };
              }
            });
            if (Object.keys(nextVoteMap).length > 0) {
              setVotes((prev) => ({ ...prev, ...nextVoteMap }));
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      console.warn('Could not fetch feed items:', err);
      if (!append) setFeedItems([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadFeed(1, false);
  }, [contentTypeFilter, feedSort]);

  // Đồng bộ danh sách đánh dấu lưu (Bookmark) của người dùng trên cả 3 loại nội dung
  useEffect(() => {
    if (!currentUser) return;
    Promise.allSettled([
      bookmarkApi.getBookmarks('Question'),
      bookmarkApi.getBookmarks('Article'),
      bookmarkApi.getBookmarks('Workflow'),
    ]).then(([qRes, aRes, wRes]) => {
      const newBookmarkedIds = new Set<string>();
      const newBookmarkMap = new Map<string, number | string>();

      if (qRes.status === 'fulfilled' && Array.isArray(qRes.value)) {
        qRes.value.forEach((b: any) => {
          const idStr = `q-${b.targetId}`;
          newBookmarkedIds.add(idStr);
          newBookmarkMap.set(idStr, b.id);
        });
      }
      if (aRes.status === 'fulfilled' && Array.isArray(aRes.value)) {
        aRes.value.forEach((b: any) => {
          const idStr = `art-${b.targetId}`;
          newBookmarkedIds.add(idStr);
          newBookmarkMap.set(idStr, b.id);
        });
      }
      if (wRes.status === 'fulfilled' && Array.isArray(wRes.value)) {
        wRes.value.forEach((b: any) => {
          const idStr = `wf-${b.targetId}`;
          newBookmarkedIds.add(idStr);
          newBookmarkMap.set(idStr, b.id);
        });
      }

      setBookmarkedIds(newBookmarkedIds);
      setBookmarkMap(newBookmarkMap);
    }).catch(() => {});
  }, [currentUser]);

  // Theo dõi phần tử cuối danh sách để tự động tải thêm bài (Infinite Scroll)
  useEffect(() => {
    if (!sentinelRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first.isIntersecting && hasMore && !loading && !loadingMore) {
          loadFeed(page + 1, true);
        }
      },
      { threshold: 0.1, rootMargin: '300px' }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, contentTypeFilter, feedSort]);

  // Xử lý bình chọn (Upvote/Downvote) với cập nhật optimistic và gửi thông báo cho tác giả
  const handleVote = async (item: UnifiedFeedItem, direction: 'UP' | 'DOWN') => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    const current = votes[item.id] || { count: 0, userVote: null };
    const voteValue = direction === 'UP' ? 1 : -1;

    let nextVote: 'UP' | 'DOWN' | null = direction;
    let nextCount = current.count;

    if (current.userVote === direction) {
      nextVote = null;
      nextCount -= voteValue;
    } else if (current.userVote) {
      nextCount += voteValue * 2;
    } else {
      nextCount += voteValue;
    }

    const optimistic = { count: nextCount, userVote: nextVote };
    setVotes((prev) => ({ ...prev, [item.id]: optimistic }));

    if (item.numericId > 0) {
      try {
        const targetType = item.type;
        if (current.userVote === direction) {
          await voteApi.removeVote(targetType, item.numericId);
        } else {
          await voteApi.vote({
            target_type: targetType,
            target_id: item.numericId,
            vote_value: voteValue,
          });
        }
        const stats = await voteApi.getStats(targetType, item.numericId);
        setVotes((prev) => ({
          ...prev,
          [item.id]: {
            count: stats.score,
            userVote: stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null,
          },
        }));

        if (current.userVote !== direction && item.authorUserId && String(item.authorUserId) !== String(currentUser?.id)) {
          const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
          const isUp = direction === 'UP';
          const actionUrl =
            item.type === 'ARTICLE'
              ? `/articles/${item.numericId}`
              : item.type === 'WORKFLOW'
              ? `/workflows/${item.numericId}`
              : `/discussions/${item.numericId}`;
          notificationApi.createNotification({
            recipientUserId: Number(item.authorUserId),
            type: isUp ? 'UPVOTE' : 'DOWNVOTE',
            title: isUp
              ? `${senderName} đã upvote bài viết của bạn`
              : `${senderName} đã downvote bài viết của bạn`,
            message: `"${item.title.slice(0, 80)}..."`,
            actionUrl,
            targetType: item.type,
            targetId: item.numericId,
          });
        }
      } catch (err) {
        console.warn('Vote submission error:', err);
        setVotes((prev) => ({ ...prev, [item.id]: current }));
      }
    }
  };

  // Bật/tắt lưu (Bookmark) một mục trên bảng tin
  const toggleBookmark = async (item: UnifiedFeedItem) => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    const isBookmarked = bookmarkedIds.has(item.id);
    const existingBookmarkId = bookmarkMap.get(item.id);

    if (isBookmarked && existingBookmarkId) {
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      try {
        await bookmarkApi.removeBookmark(existingBookmarkId);
        setBookmarkMap((prev) => {
          const next = new Map(prev);
          next.delete(item.id);
          return next;
        });
      } catch (err) {
        console.warn('Failed to remove bookmark:', err);
      }
    } else {
      setBookmarkedIds((prev) => new Set(prev).add(item.id));
      try {
        const bookmarkType = item.type === 'ARTICLE' ? 'Article' : item.type === 'WORKFLOW' ? 'Workflow' : 'Question';
        const res = await bookmarkApi.addBookmark(bookmarkType, item.numericId);
        const bId = res?.bookmark_id ?? res?.data?.bookmark_id ?? res?.id ?? Date.now();
        setBookmarkMap((prev) => new Map(prev).set(item.id, bId));
      } catch (err) {
        console.warn('Failed to add bookmark:', err);
      }
    }
  };

  // Xóa bài viết/câu hỏi/quy trình qua API và gỡ khỏi danh sách hiển thị
  const handleDeleteItem = async (item: { id: string; numericId: number; type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW' }) => {
    try {
      if (item.type === 'QUESTION') {
        await questionApi.deleteQuestion(item.numericId);
      } else if (item.type === 'ARTICLE') {
        await articleApi.deleteArticle(item.numericId);
      } else if (item.type === 'WORKFLOW') {
        await workflowApi.deleteWorkflow(item.numericId);
      }
    } catch (err) {
      console.warn('Failed to delete item:', err);
    }
    setFeedItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  // Xác định tên hiển thị chính xác của tác giả (ưu tiên hồ sơ thực, tránh tên giữ chỗ)
  const getAuthorName = (item: UnifiedFeedItem) => {
    if (item.isAnonymous) return t('common.anonymous', 'Ẩn danh FPTer');
    const authorId = Number(item.authorUserId);
    if (authorId && currentUser?.id && String(authorId) === String(currentUser.id)) {
      return currentUser.fullName || (currentUser as any)?.displayName || currentUser.email?.split('@')[0] || t('common.you', 'Bạn');
    }
    const rawName = item.authorDisplayName;
    if (rawName && typeof rawName === 'string' && rawName.trim()) {
      const trimmed = rawName.trim();
      const isPlaceholder =
        trimmed.startsWith('Sinh viên') ||
        trimmed.startsWith('User #') ||
        trimmed === 'Thành viên FHub' ||
        trimmed === 'FHub Member' ||
        trimmed === 'Anonymous Student';
      if (!isPlaceholder) return trimmed;
    }
    if (authorId && authorProfiles[authorId]?.fullName) {
      return authorProfiles[authorId].fullName;
    }
    const knownUsers: Record<number, string> = {
      1: 'Nguyễn Văn An',
      2: 'Trần Minh Hoàng',
      3: 'Lê Thị Mai',
      4: 'Phạm Đức Anh',
      5: 'Đỗ Hoàng Nam',
      6: 'Vũ Hải Đăng',
      7: 'Bùi Phương Thảo',
      8: 'Ngô Quốc Bảo',
      9: 'Lê Thị Thu Thảo',
      10: 'Trần Văn Mạnh',
      13: 'Tăng Minh Vĩnh Quang',
    };
    if (authorId && knownUsers[authorId]) {
      return knownUsers[authorId];
    }
    return t('common.fhubMember', 'Thành viên FHub');
  };

  // Lấy đường dẫn ảnh đại diện của tác giả từ hồ sơ hiện tại hoặc bộ đệm
  const getAuthorAvatar = (item: UnifiedFeedItem) => {
    if (item.isAnonymous) return '';
    const authorId = Number(item.authorUserId);
    if (authorId && currentUser?.id && String(authorId) === String(currentUser.id) && currentUser.avatarUrl) {
      return currentUser.avatarUrl;
    }
    if (authorId && authorProfiles[authorId]?.avatarUrl) {
      return authorProfiles[authorId].avatarUrl;
    }
    if (item.authorAvatarUrl && item.authorAvatarUrl.trim()) return item.authorAvatarUrl.trim();
    return '';
  };

  // Tạo đường dẫn trang chi tiết tương ứng với loại nội dung
  const getItemUrl = (item: UnifiedFeedItem) => {
    if (item.type === 'ARTICLE') return `/articles/${item.numericId}`;
    if (item.type === 'WORKFLOW') return `/workflows/${item.numericId}`;
    return `/discussions/${item.numericId}`;
  };

  return (
    <div className="space-y-6">
      {/* Thẻ chào mừng và thông tin sinh viên */}
      {!feedVisibility.hideWelcomeBanner && (
      <div className="rainbow-glow-card bg-white dark:bg-[#272727] rounded-2xl p-6 border border-slate-200/90 dark:border-transparent shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-blue-400 border border-blue-100 dark:border-blue-800 cursor-default"
            title={`${t(campusInfo.fullName)}${campusInfo.address ? `\n${t('Địa chỉ:')} ${campusInfo.address}` : ''}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#0076D1] dark:bg-blue-400" />
            <span>{t('common.campus', 'Campus')}: {campusInfo.shortName}</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
            {t('auth.welcomeBack', 'Chào mừng trở lại FHub')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
            {t('app.tagline', 'Học tập, cộng tác, chia sẻ kiến thức và cùng phát triển với cộng đồng học thuật của bạn.')}
          </p>
        </div>

        {/* Huy hiệu thông tin người dùng hiện tại */}
        <div className="flex items-center gap-3 bg-slate-50 dark:bg-[#333333] p-2.5 px-4 rounded-xl border border-slate-100 dark:border-[#272727] shrink-0">
          <div className="w-10 h-10 rounded-full bg-[#0076D1] text-white flex items-center justify-center font-bold text-xs ring-2 ring-blue-100 dark:ring-blue-900 shrink-0 overflow-hidden">
            {currentUser?.avatarUrl ? (
              <img
                src={normalizeMediaUrl(currentUser.avatarUrl)}
                alt={studentName}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as any).style.display = 'none'; }}
              />
            ) : (
              <span>{studentInitials}</span>
            )}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{studentName}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[150px]" title={currentUserMajor}>
                {currentUserMajor}
              </span>
              {studentIdDisplay && (
                <>
                  <span className="text-slate-300 dark:text-slate-600 text-[10px]">•</span>
                  <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                    {studentIdDisplay}
                  </span>
                </>
              )}
              <span className="text-slate-300 dark:text-slate-600 text-[10px]">•</span>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-100 dark:border-emerald-800">
                {currentUser?.karma || 0} pts
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Lối tắt điều hướng nhanh đến 8 phân hệ cốt lõi */}
      {!feedVisibility.hideQuickShortcuts && (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t('feed.quickShortcuts', 'Phím tắt truy cập nhanh')}
          </h2>
          <span className="text-[11px] text-slate-400">{t('feed.eightModules', '8 phân hệ học tập')}</span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5">
          {[
            { label: t('nav.workflows', 'Quy trình'), path: '/workflows', icon: Layers, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-400' },
            { label: t('nav.articles', 'Bài viết'), path: '/articles', icon: FileCode, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400' },
            { label: t('nav.materials', 'Tài liệu'), path: '/materials', icon: BookOpen, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400' },
            { label: t('nav.ratings', 'Đánh giá'), path: '/course-ratings', icon: Sparkles, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400' },
            { label: t('nav.courses', 'Môn học'), path: '/courses', icon: GraduationCap, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400' },
            { label: t('nav.discussions', 'Thảo luận'), path: '/discussions', icon: HelpCircle, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-400' },
            { label: t('nav.helpdesk', 'Hỗ trợ'), path: '/tickets', icon: LifeBuoy, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-400' },
            { label: t('nav.reputation', 'Uy tín'), path: '/reputation-rules', icon: Award, color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 dark:text-orange-400' },
          ].map((item, idx) => {
            const IconComp = item.icon;
            return (
              <Link
                key={idx}
                to={item.path}
                className="quick-access-card rainbow-glow-card h-[76px] sm:h-[84px] p-2 flex flex-col items-center justify-between bg-white dark:bg-[#272727] rounded-xl sm:rounded-2xl border border-[#38BDF8] dark:border-transparent text-center group cursor-pointer shadow-2xs"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${item.color}`}>
                  <IconComp className="w-4 h-4" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 leading-tight text-center truncate w-full px-0.5">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      )}

      {/* Banner giới thiệu kho tài liệu học tập */}
      {!feedVisibility.hideResourceLibrary && (
      <div className="rainbow-glow-card bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent rounded-2xl p-4 sm:p-5 border border-blue-100 dark:border-blue-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#0076D1] text-white flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t('feed.resourceLibraryTitle', 'Kho lưu trữ tài liệu học tập FPT')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('feed.resourceLibraryDesc', 'Đóng góp slide, đề thi mẫu, đồ án và tài liệu học tập để tích lũy điểm uy tín và mở khóa huy hiệu.')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <Link
            to="/materials"
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#0076D1] dark:text-blue-400 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 hover:bg-blue-50 transition-colors shadow-2xs"
          >
            {t('feed.exploreMaterials', 'Khám phá tài liệu')}
          </Link>
        </div>
      </div>
      )}

      {/* Bảng tin tổng hợp cuộn vô hạn: Câu hỏi, Bài viết và Quy trình */}
      <div className="bg-white dark:bg-[#272727] rounded-2xl border border-slate-200/90 dark:border-transparent dark:hover:border-[#444444] shadow-2xs overflow-hidden transition-colors">
        {/* Tiêu đề mục bảng tin */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0076D1] dark:text-blue-400 flex items-center justify-center font-bold">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {t('feed.unifiedFeedTitle', 'Bảng tin hoạt động & Thảo luận cộng đồng')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('feed.unifiedFeedSubtitle', 'Dòng thời gian tích hợp: Hỏi đáp, Bài viết chuyên sâu và Quy trình chia sẻ từ sinh viên FPT.')}
              </p>
            </div>
          </div>

          {/* Nút mở Modal đặt câu hỏi nhanh */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={() => {
                if (!currentUser) {
                  navigate('/login');
                  return;
                }
                setIsAskModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 transition-all cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t('feed.askQuestionNow', 'Đặt câu hỏi ngay')}</span>
            </button>
          </div>
        </div>

        {/* Thanh bộ lọc loại nội dung và sắp xếp (thu gọn dạng dropdown) */}
        <div
          ref={filterBarRef}
          className="px-4 py-2.5 bg-slate-50/60 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
        >
          {/* Dropdown chọn loại nội dung */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === 'type' ? null : 'type'))}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0076D1] transition-colors cursor-pointer shadow-2xs"
            >
              <span className="text-slate-400 font-normal">Hiển thị:</span>
              <span className="text-[#0076D1] dark:text-blue-400 font-bold">
                {contentTypeFilter === 'ALL'
                  ? t('feed.allSources', 'Tất cả')
                  : contentTypeFilter === 'QUESTION'
                  ? t('nav.questions', 'Hỏi đáp & Thảo luận')
                  : contentTypeFilter === 'ARTICLE'
                  ? t('nav.articles', 'Bài viết')
                  : t('nav.workflows', 'Quy trình')}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${openDropdown === 'type' ? 'rotate-180' : ''}`} />
            </button>

            {openDropdown === 'type' && (
              <div className="absolute left-0 mt-1.5 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg py-1 z-30">
                {[
                  { id: 'ALL' as const, label: t('feed.allSources', 'Tất cả'), icon: Compass, color: 'text-slate-500' },
                  { id: 'QUESTION' as const, label: t('nav.questions', 'Hỏi đáp & Thảo luận'), icon: HelpCircle, color: 'text-blue-500' },
                  { id: 'ARTICLE' as const, label: t('nav.articles', 'Bài viết'), icon: FileCode, color: 'text-pink-500' },
                  { id: 'WORKFLOW' as const, label: t('nav.workflows', 'Quy trình'), icon: Layers, color: 'text-indigo-500' },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = contentTypeFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setContentTypeFilter(opt.id);
                        setOpenDropdown(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50/80 dark:bg-blue-950/50 text-[#0076D1] dark:text-blue-400 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className={`w-3.5 h-3.5 ${opt.color}`} />
                        {opt.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dropdown chọn tiêu chí sắp xếp */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === 'sort' ? null : 'sort'))}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0076D1] transition-colors cursor-pointer shadow-2xs"
            >
              <span className="text-slate-400 font-normal">{t('common.sort', 'Sắp xếp')}:</span>
              <span className="text-[#0076D1] dark:text-blue-400 font-bold">
                {feedSort === 'forYou'
                  ? t('feed.forYou', 'Dành cho bạn')
                  : feedSort === 'following'
                  ? 'Đang theo dõi'
                  : feedSort === 'trending'
                  ? 'Xu hướng'
                  : feedSort === 'newest'
                  ? t('feed.recent', 'Mới nhất')
                  : feedSort === 'votes'
                  ? t('feed.topVoted', 'Tương tác nhiều')
                  : t('feed.unanswered', 'Chưa trả lời')}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${openDropdown === 'sort' ? 'rotate-180' : ''}`} />
            </button>

            {openDropdown === 'sort' && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg py-1 z-30">
                {[
                  { id: 'forYou' as const, label: t('feed.forYou', 'Dành cho bạn') },
                  { id: 'following' as const, label: 'Đang theo dõi' },
                  { id: 'trending' as const, label: 'Xu hướng' },
                  { id: 'newest' as const, label: t('feed.recent', 'Mới nhất') },
                  { id: 'votes' as const, label: t('feed.topVoted', 'Tương tác nhiều') },
                  ...((contentTypeFilter === 'ALL' || contentTypeFilter === 'QUESTION')
                    ? [{ id: 'unanswered' as const, label: t('feed.unanswered', 'Chưa trả lời') }]
                    : []),
                ].map((opt) => {
                  const active = feedSort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFeedSort(opt.id);
                        setOpenDropdown(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50/80 dark:bg-blue-950/50 text-[#0076D1] dark:text-blue-400 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Danh sách nội dung bảng tin */}
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0076D1]" />
            <p className="text-xs">{t('common.loading', 'Đang tải bảng tin học tập...')}</p>
          </div>
        ) : feedItems.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            <Compass className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">
              {t('feed.emptyFeed', 'Chưa có nội dung nào trong danh mục này')}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {t('feed.emptyFeedDesc', 'Hãy là người đầu tiên đặt câu hỏi hoặc chia sẻ bài viết để xây dựng cộng đồng FPT!')}
            </p>
            <button
              onClick={() => {
                if (!currentUser) {
                  navigate('/login');
                  return;
                }
                setIsAskModalOpen(true);
              }}
              className="mt-3 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700 transition-colors shadow-2xs"
            >
              + {t('feed.askQuestionNow', 'Đặt câu hỏi ngay')}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {feedItems.map((item) => {
              const authorName = getAuthorName(item);
              const authorId = Number(item.authorUserId);
              const authorAvatar = getAuthorAvatar(item);
              const itemUrl = getItemUrl(item);
              const voteInfo = votes[item.id] || { count: (item.upvoteCount || 0) - (item.downvoteCount || 0), userVote: null };
              const currentUserId = currentUser?.id || (currentUser as any)?.userId;
              const isOwner = Boolean(
                currentUser?.role === 'Admin' ||
                (authorId && currentUserId && (
                  String(authorId) === String(currentUserId) ||
                  String(authorId).replace(/\D/g, '') === String(currentUserId).replace(/\D/g, '')
                )) ||
                (item.authorDisplayName && currentUser?.fullName && item.authorDisplayName.trim().toLowerCase() === currentUser.fullName.trim().toLowerCase())
              );

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex items-start gap-3 sm:gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {/* Cột trái: Bộ đếm bình chọn (Upvote/Downvote) */}
                  <div className="flex flex-col items-center justify-center min-w-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl p-1 shrink-0 self-start shadow-2xs">
                    <button
                      onClick={() => handleVote(item, 'UP')}
                      className={`p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer transition-colors ${
                        voteInfo.userVote === 'UP' ? 'text-[#0076D1] font-bold' : 'text-slate-400'
                      }`}
                      title="Bình chọn tích cực (Upvote)"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 my-0.5">
                      {voteInfo.count}
                    </span>
                    <button
                      onClick={() => handleVote(item, 'DOWN')}
                      className={`p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer transition-colors ${
                        voteInfo.userVote === 'DOWN' ? 'text-rose-600 font-bold' : 'text-slate-400'
                      }`}
                      title="Bình chọn tiêu cực (Downvote)"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Cột phải: Nội dung chi tiết mục bảng tin */}
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Thông tin tác giả và thời gian đăng */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {item.isAnonymous ? (
                          <>
                            <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-purple-600 dark:text-purple-300 font-bold text-[10px] shrink-0 border border-purple-200 dark:border-purple-800">
                              ?
                            </div>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {authorName}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/50 dark:border-purple-800/60 font-semibold">
                              {t('common.anonymous', 'Ẩn danh')}
                            </span>
                          </>
                        ) : (
                          <UserHoverCard
                            userId={authorId}
                            initialData={{
                              fullName: authorName,
                              avatarUrl: authorAvatar,
                            }}
                          >
                            <div className="flex items-center gap-2 group cursor-pointer">
                              <div className="relative shrink-0">
                                <img
                                  src={normalizeMediaUrl(authorAvatar) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
                                  alt={authorName}
                                  className="w-6 h-6 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                />
                                {authorId > 0 && onlineUsers[authorId] && (
                                  <span
                                    title="Đang trực tuyến"
                                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900"
                                  />
                                )}
                              </div>
                              <span className="font-bold text-slate-800 dark:text-slate-200 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:underline transition-colors">
                                {authorName}
                              </span>
                              {((authorId === Number(currentUser?.id) && currentUser?.isExternal) || (authorProfiles[authorId] as any)?.isExternal) ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 shadow-2xs">
                                  {t('Sinh viên ngoài hệ thống')}
                                </span>
                              ) : (item.isAlumni || isUserAlumni({
                                studentId: (authorProfiles[authorId] as any)?.studentId || authorName,
                                email: (authorProfiles[authorId] as any)?.email,
                                role: (authorProfiles[authorId] as any)?.role,
                              })) && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 shadow-2xs">
                                  <Award className="w-3 h-3 text-amber-600" />
                                  Alumni
                                </span>
                              )}
                            </div>
                          </UserHoverCard>
                        )}

                        <span className="text-slate-400">
                          • {formatDisplayDate(item.createdAt) || t('common.recent', 'Mới đây')}
                        </span>
                      </div>

                      {/* Nhãn phân loại và menu thao tác */}
                      <div className="flex items-center gap-2">
                        {item.type === 'ARTICLE' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300 border border-pink-200/60 dark:border-pink-800">
                            Bài viết
                          </span>
                        )}
                        {item.type === 'WORKFLOW' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                            {item.stepCount || 1} bước
                          </span>
                        )}
                        {item.courseId && (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-blue-50 text-[#0076D1] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-100 dark:border-blue-800">
                            #{item.courseCode || `Môn ${item.courseId}`}
                          </span>
                        )}
                        <ContentActionMenu
                          targetType={item.type}
                          targetId={item.numericId}
                          targetTitle={item.title}
                          shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}${itemUrl}`}
                          isOwner={isOwner}
                          onDelete={() => setDeletingItem({ id: item.id, numericId: item.numericId, title: item.title, type: item.type })}
                          deleteLabel={t('common.delete', 'Xóa')}
                        />
                      </div>
                    </div>

                    {/* Tiêu đề bài đăng */}
                    <Link
                      to={itemUrl}
                      className="block text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 hover:text-[#0076D1] dark:hover:text-blue-400 transition-colors leading-snug"
                    >
                      {item.title}
                    </Link>

                    {/* Đoạn tóm tắt nội dung */}
                    {item.summary && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {item.summary}
                      </p>
                    )}

                    {/* Ảnh bìa thu nhỏ cho bài viết */}
                    {item.type === 'ARTICLE' && item.coverImageUrl && (
                      <ArticleFeedCover
                        url={item.coverImageUrl}
                        title={item.title}
                        onClick={() => navigate(itemUrl)}
                      />
                    )}

                    {/* Lưới ảnh đính kèm cho câu hỏi */}
                    {item.type === 'QUESTION' && item.mediaUrls && item.mediaUrls.length > 0 && (
                      <div className="pt-1">
                        {item.mediaUrls.length === 1 ? (
                          <div className="relative group max-w-lg rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900/5">
                            <img
                              src={normalizeMediaUrl(item.mediaUrls[0])}
                              alt="Đính kèm"
                              className="w-full max-h-80 object-cover rounded-xl hover:scale-[1.01] transition-transform cursor-pointer"
                              onClick={() => navigate(itemUrl)}
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5 max-w-lg rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                            {item.mediaUrls.slice(0, 2).map((url, imgIdx) => (
                              <div key={imgIdx} className="relative aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <img
                                  src={normalizeMediaUrl(url)}
                                  alt="Đính kèm"
                                  className="w-full h-full object-cover hover:scale-105 transition-transform cursor-pointer"
                                  onClick={() => navigate(itemUrl)}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Hàng thống kê và nút thao tác cuối thẻ */}
                    <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-4">
                        {item.type === 'QUESTION' ? (
                          <span className="flex items-center gap-1.5 font-medium">
                            <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                            {item.answerCount || 0} {t('common.answersCount', 'câu trả lời')}
                          </span>
                        ) : item.type === 'ARTICLE' ? (
                          <span className="flex items-center gap-1.5 font-medium text-slate-400">
                            <Clock className="w-3.5 h-3.5" />
                            {item.readTimeMinutes || 3} {t('common.minutesRead', 'phút đọc')}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 font-medium text-indigo-500">
                            <Layers className="w-3.5 h-3.5" />
                            {item.stepCount || 1} {t('common.steps', 'bước thực hiện')}
                          </span>
                        )}

                        <button
                          onClick={() => toggleBookmark(item)}
                          className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
                            bookmarkedIds.has(item.id)
                              ? 'text-[#0076D1] dark:text-blue-400 font-bold'
                              : 'text-slate-500 hover:text-[#0076D1] dark:hover:text-blue-400'
                          }`}
                          title={bookmarkedIds.has(item.id) ? t('common.saved', 'Đã lưu') : t('common.bookmark', 'Lưu')}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${bookmarkedIds.has(item.id) ? 'fill-current' : ''}`} />
                          <span>{bookmarkedIds.has(item.id) ? t('common.saved', 'Đã lưu') : t('common.bookmark', 'Lưu')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShareModalData({
                              isOpen: true,
                              title: item.title,
                              url: itemUrl,
                              description: item.summary,
                            });
                          }}
                          className="flex items-center gap-1.5 cursor-pointer text-slate-500 hover:text-[#0076D1] dark:hover:text-blue-400 transition-colors"
                          title={t('common.share', 'Chia sẻ')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>{t('common.share', 'Chia sẻ')}</span>
                        </button>
                      </div>

                      <Link
                        to={itemUrl}
                        className="text-xs font-semibold text-[#0076D1] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>
                          {item.type === 'ARTICLE'
                            ? t('common.readArticle', 'Đọc bài viết')
                            : item.type === 'WORKFLOW'
                            ? t('common.viewWorkflow', 'Xem quy trình')
                            : t('common.viewQuestion', 'Xem chi tiết')}
                        </span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Điểm kích hoạt cuộn vô hạn (Infinite Scroll) và trạng thái tải thêm */}
        <div ref={sentinelRef} className="py-5 text-center bg-slate-50/40 dark:bg-slate-800/20">
          {loadingMore && (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#0076D1]" />
              <span>{t('common.loadingMore', 'Đang tải thêm nội dung...')}</span>
            </div>
          )}
          {!hasMore && !loading && feedItems.length > 0 && (
            <span className="text-[11px] text-slate-400 font-medium">
              {t('feed.allCaughtUp', 'Bạn đã xem hết các bài viết mới nhất trên bảng tin 🎉')}
            </span>
          )}
        </div>
      </div>

      {/* Modal chia sẻ liên kết bài viết */}
      {shareModalData && (
        <SocialShareModal
          isOpen={shareModalData.isOpen}
          onClose={() => setShareModalData(null)}
          title={shareModalData.title}
          url={shareModalData.url}
          description={shareModalData.description}
        />
      )}

      {/* Modal xác nhận xóa nội dung */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
              {t('common.confirmDelete', 'Xác nhận xóa nội dung?')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t('common.confirmDeleteDesc', 'Bạn có chắc chắn muốn xóa bài viết "{title}"? Toàn bộ dữ liệu liên quan sẽ bị gỡ bỏ khỏi nền tảng.', { title: deletingItem.title })}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                {t('common.cancel', 'Hủy')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const toDel = deletingItem;
                  setDeletingItem(null);
                  if (toDel) await handleDeleteItem(toDel);
                }}
                className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                {t('common.delete', 'Xác nhận xóa')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal đặt câu hỏi mới */}
      <AskQuestionModal
        isOpen={isAskModalOpen}
        onClose={() => setIsAskModalOpen(false)}
        onCreated={() => {
          setIsAskModalOpen(false);
          loadFeed(1, false);
        }}
      />
    </div>
  );
};
