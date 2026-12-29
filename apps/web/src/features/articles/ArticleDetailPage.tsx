import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FileText,
  Bookmark,
  Share2,
  Clock,
  Eye,
  ArrowLeft,
  Sparkles,
  Layers,
  Check,
  Copy,
  Plus,
  MessageSquare,
  CornerDownRight,
  ListFilter,
  Send,
  Edit3,
  Trash2,
  X,
  ChevronUp,
  ChevronDown,
  Award,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/common/Card';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Textarea } from '../../components/common/Input';
import { MarkdownPreview } from '../../components/common/MarkdownPreview';
import { articleApi } from '../../services/api/contentApi';
import { voteApi, bookmarkApi, notificationApi, profileApi, followApi, studentReputationApi } from '../../services/api/studentApi';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { formatDisplayDate, calculateReadingTime, isUserAlumni } from '../../utils/fptEmailValidator';
import { ContentActionMenu } from '../../components/common/ContentActionMenu';
import { SocialShareModal } from '../../components/common/SocialShareModal';
import { UserHoverCard } from '../../components/common/UserHoverCard';
import { SeriesSidebarCard, invalidateSeriesCache } from '../../components/common/SeriesSidebarCard';
import { MentionInput, MentionText, extractMentionedUserIds, formatMentionPreview } from '../../components/common/MentionInput';
import { resolveUserCampus } from '../../utils/taxonomyUtils';
import {
  loadAllSemanticTags,
  getSemanticTagMap,
  resolveTagNames,
  resolveCategoryFromTags,
} from '../../utils/tagUtils';

// Trang chi tiết bài viết học thuật, hỗ trợ vote, bookmark, bình luận và theo dõi tác giả
export const ArticleDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { formatDate, locale, t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [article, setArticle] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);

  // Tải chi tiết bài viết, thẻ ngữ nghĩa, thông tin tác giả, vote và bookmark
  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    let isMounted = true;
    const loadDetail = async () => {
      try {
        setIsLoading(true);
        const [data, tagsRes] = await Promise.all([
          articleApi.getArticleById(id),
          loadAllSemanticTags(),
        ]);
        if (isMounted && data) {
          const tagMap = getSemanticTagMap(tagsRes);
          const tags = resolveTagNames(data.semanticTagIds, tagMap);
          const category = resolveCategoryFromTags(data.semanticTagIds, tagMap) || (tags.length > 0 ? tags[0] : t("Bài viết học thuật"));
          setArticle({
            id: String(data.articleId),
            version: data.version,
            title: data.title,
            summary: data.summary || '',
            content: data.content || '',
            coverImage: data.coverImageUrl || '',
            createdAt: data.createdAt,
            readTimeMinutes: calculateReadingTime(data.content, data.summary, data.title),
            viewsCount: 0,
            category,
            tags,
            authorUserId: data.authorUserId,
            author: {
              fullName: data.authorStaffId
                ? 'FPT Faculty Staff'
                : (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? (currentUser.fullName || null) : null) || (data as any).authorDisplayName || (data as any).authorName || (data.authorUserId ? `Sinh viên FPT (#${data.authorUserId})` : 'Thành viên FHub'),
              role: data.authorStaffId
                ? 'Staff'
                : (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? (currentUser.role || 'Student') : 'Student'),
              campus: (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? resolveUserCampus(currentUser) : resolveUserCampus(data)),
              major: (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? (currentUser.major || '') : ''),
              studentId: (data.authorUserId && currentUser?.id && String(data.authorUserId) === String(currentUser.id) ? (currentUser.studentId || '') : ''),
              avatarUrl: '',
              bio: '',
            },
          });
          setVoteScore(0);
          setUserVote(null);

          if (data.authorUserId) {
            const authorId = Number(data.authorUserId);

            // 1. Tải hồ sơ tác giả & vai trò thực từ DB (Profile + Identity)
            const isAuthorSelf = Boolean(currentUser?.id && String(authorId) === String(currentUser.id));
            Promise.allSettled([
              profileApi.getProfile(authorId),
              isAuthorSelf ? Promise.resolve(null) : profileApi.getUserRoleInfo(authorId),
            ]).then(([profileRes, roleRes]) => {
              if (!isMounted) return;
              const p: any = profileRes.status === 'fulfilled' ? profileRes.value : null;
              const roleInfo = roleRes.status === 'fulfilled' ? roleRes.value : null;
              if (!p && !roleInfo) return;
              const realName = p?.displayName || p?.fullName || (data as any).authorDisplayName || (data as any).authorName;
              setArticle((prev: any) => prev ? {
                ...prev,
                author: {
                  ...prev.author,
                  fullName: realName || prev.author.fullName,
                  role: data.authorStaffId
                    ? 'Staff'
                    : isAuthorSelf
                    ? (currentUser?.role || prev.author.role)
                    : (roleInfo?.role || prev.author.role),
                  isExternal: isAuthorSelf ? Boolean(currentUser?.isExternal) : Boolean(roleInfo?.isExternal),
                  studentId: isAuthorSelf ? (currentUser?.studentId || prev.author.studentId || '') : (roleInfo?.studentCode || prev.author.studentId || ''),
                  avatarUrl: p?.avatarUrl || prev.author.avatarUrl,
                  campus: resolveUserCampus(p) || roleInfo?.campus || prev.author.campus || '',
                  major: p?.majorCode || p?.major || prev.author.major || '',
                  bio: p?.bio || prev.author.bio || '',
                }
              } : prev);
              if (p?.bio) {
                setAuthorStats((prev) => ({
                  ...prev,
                  bio: p.bio || '',
                }));
              }
            }).catch(() => {});

            // 2. Tải thống kê theo dõi, trạng thái follow, karma và số bài viết của tác giả
            Promise.allSettled([
              followApi.getFollowStats(authorId),
              followApi.getFollowStatus(authorId),
              studentReputationApi.getAccount(authorId),
              articleApi.getArticles({ authorUserId: authorId, pageSize: 1 })
            ]).then(([statsRes, statusRes, repRes, articlesRes]) => {
              if (!isMounted) return;
              if (statsRes.status === 'fulfilled' && statsRes.value) {
                setAuthorStats((prev) => ({
                  ...prev,
                  followersCount: statsRes.value.followers_count ?? 0,
                }));
              }
              if (statusRes.status === 'fulfilled' && statusRes.value) {
                setIsFollowingAuthor(Boolean(statusRes.value.is_following));
              }
              if (repRes.status === 'fulfilled' && repRes.value) {
                const rep = repRes.value;
                setAuthorStats((prev) => ({
                  ...prev,
                  karma: rep.karma ?? rep.total_points ?? rep.points ?? 0,
                }));
              }
              if (articlesRes.status === 'fulfilled' && articlesRes.value) {
                setAuthorStats((prev) => ({
                  ...prev,
                  articlesCount: articlesRes.value.totalCount ?? 1,
                }));
              }
            }).catch(() => {});
          }

          // Tải điểm vote và trạng thái bookmark của bài viết
          const numId = Number(id.replace(/\D/g, ''));
          if (numId) {
            try {
              const stats = await voteApi.getStats('ARTICLE', numId);
              if (isMounted) {
                setVoteScore(stats.score);
                setUserVote(stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null);
              }
            } catch {}

            try {
              const bList = await bookmarkApi.getBookmarks('Article');
              const found = bList.find((b) => Number(b.targetId) === numId);
              if (found && isMounted) {
                setIsBookmarked(true);
                setBookmarkId(found.id);
              }
            } catch {}
          }
        }
      } catch (err) {
        if (isMounted) setArticle(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    loadDetail();
    return () => { isMounted = false; };
  }, [id]);

  const [userVote, setUserVote] = useState<'UP' | 'DOWN' | null>(null);
  const [voteScore, setVoteScore] = useState<number>(0);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkId, setBookmarkId] = useState<number | string | null>(null);
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [coverImageError, setCoverImageError] = useState(false);
  const [authorStats, setAuthorStats] = useState<{
    followersCount: number;
    karma: number;
    articlesCount: number;
    bio?: string;
  }>({
    followersCount: 0,
    karma: 0,
    articlesCount: 1,
    bio: '',
  });
  const [isCopiedShare, setIsCopiedShare] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Bật/tắt theo dõi tác giả bài viết
  const handleToggleFollow = async () => {
    if (!article?.authorUserId || isFollowLoading) return;
    const authorId = Number(article.authorUserId);
    setIsFollowLoading(true);
    try {
      if (isFollowingAuthor) {
        await followApi.unfollowUser(authorId);
        setIsFollowingAuthor(false);
        setAuthorStats((prev) => ({ ...prev, followersCount: Math.max(0, prev.followersCount - 1) }));
      } else {
        await followApi.followUser(authorId);
        setIsFollowingAuthor(true);
        setAuthorStats((prev) => ({ ...prev, followersCount: prev.followersCount + 1 }));
      }
    } catch (err) {
      console.warn('Failed to toggle follow author:', err);
    } finally {
      setIsFollowLoading(false);
    }
  };

  const isOwnArticle = Boolean(
    currentUser?.id &&
    article?.authorUserId &&
    String(currentUser.id).replace(/\D/g, '') === String(article.authorUserId).replace(/\D/g, '')
  );

  const isArticleOwner = Boolean(
    currentUser && (
      (article?.authorUserId && (
        String(currentUser.id) === String(article.authorUserId) ||
        String(currentUser.id).replace(/\D/g, '') === String(article.authorUserId).replace(/\D/g, '')
      )) ||
      currentUser.role === 'Admin'
    )
  );

  // Sao chép liên kết bài viết vào clipboard
  const handleShareArticle = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.clipboard && url) {
      navigator.clipboard.writeText(url);
      setIsCopiedShare(true);
      setTimeout(() => setIsCopiedShare(false), 2000);
    }
  };
  const [copiedCode, setCopiedCode] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showDeleteArticleModal, setShowDeleteArticleModal] = useState(false);
  const [isDeletingArticle, setIsDeletingArticle] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [hiddenCommentIds, setHiddenCommentIds] = useState<Set<string>>(new Set());

  // Ẩn hoặc hiện bình luận cục bộ (dành cho chủ bài viết)
  const toggleHideComment = (cmtId: string) => {
    setHiddenCommentIds(prev => {
      const next = new Set(prev);
      if (next.has(cmtId)) next.delete(cmtId);
      else next.add(cmtId);
      return next;
    });
  };

  // Xử lý bình chọn (upvote/downvote) với optimistic update và gửi thông báo cho tác giả
  const handleVote = async (direction: 'UP' | 'DOWN') => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    const voteValue = direction === 'UP' ? 1 : -1;
    const prevVote = userVote;
    const prevScore = voteScore;

    let nextVote: 'UP' | 'DOWN' | null = direction;
    let nextScore = prevScore;

    if (prevVote === direction) {
      nextVote = null;
      nextScore -= voteValue;
    } else if (prevVote) {
      nextScore += voteValue * 2;
    } else {
      nextScore += voteValue;
    }

    setUserVote(nextVote);
    setVoteScore(nextScore);

    try {
      if (prevVote === direction) {
        await voteApi.removeVote('ARTICLE', numId);
      } else {
        await voteApi.vote({
          target_type: 'ARTICLE',
          target_id: numId,
          vote_value: voteValue,
        });
      }
      const stats = await voteApi.getStats('ARTICLE', numId);
      setVoteScore(stats.score);
      setUserVote(stats.myVoteValue === 1 ? 'UP' : stats.myVoteValue === -1 ? 'DOWN' : null);

      if (prevVote !== direction && article?.authorUserId && String(article.authorUserId) !== String(currentUser?.id)) {
        const senderName = currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
        const isUp = direction === 'UP';
        notificationApi.createNotification({
          recipientUserId: Number(article.authorUserId),
          type: isUp ? 'UPVOTE' : 'DOWNVOTE',
          title: isUp
            ? `${senderName} đã upvote bài viết của bạn`
            : `${senderName} đã downvote bài viết của bạn`,
          message: `"${article.title?.slice(0, 80)}..."`,
          actionUrl: `/articles/${id}`,
          targetType: 'ARTICLE',
          targetId: numId,
        });
      }
    } catch (err) {
      setUserVote(prevVote);
      setVoteScore(prevScore);
    }
  };

  // Thêm hoặc gỡ bookmark bài viết
  const toggleBookmark = async () => {
    if (!id) return;
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    if (isBookmarked && bookmarkId) {
      try {
        await bookmarkApi.removeBookmark(bookmarkId);
        setIsBookmarked(false);
        setBookmarkId(null);
      } catch (err) {
        console.warn('Failed to remove bookmark:', err);
      }
    } else {
      try {
        const res = await bookmarkApi.addBookmark('Article', numId);
        setIsBookmarked(true);
        const bId = res?.bookmark_id ?? res?.data?.bookmark_id ?? res?.id;
        setBookmarkId(bId || Date.now());
      } catch (err) {
        console.warn('Failed to add bookmark:', err);
      }
    }
  };

  const copySnippet = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Gửi bình luận mới, thông báo cho tác giả bài viết và tất cả người dùng được @mention
  const handleAddComment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUser) {
      navigate('/login');
      return;
    }
    if (!commentText.trim()) return;
    const authorName = currentUser?.fullName || (currentUser as any)?.displayName || 'Bạn (Sinh viên FHub)';
    const textToSend = commentText;
    const newCmtId = `cmt-${Date.now()}`;
    setComments([
      ...comments,
      {
        id: newCmtId,
        author: { id: currentUser?.id, fullName: authorName, avatarUrl: currentUser?.avatarUrl || '', campus: currentUser?.campus || 'FU' },
        content: textToSend,
        createdAt: t('common.justNow', 'Vừa xong'),
      },
    ]);
    setCommentText('');

    const targetArticleId = Number(id?.replace(/\D/g, '') || 0);
    const preview = formatMentionPreview(textToSend).slice(0, 100);
    const notifiedIds = new Set<number>();
    const myUid = Number(String(currentUser?.id || '').replace(/\D/g, ''));
    if (myUid > 0) notifiedIds.add(myUid);

    if (article?.authorUserId && String(article.authorUserId) !== String(currentUser?.id)) {
      const artAuthorId = Number(article.authorUserId);
      if (artAuthorId > 0) notifiedIds.add(artAuthorId);
      notificationApi.createNotification({
        recipientUserId: artAuthorId,
        type: 'COMMENT',
        title: `${authorName} đã bình luận bài viết của bạn`,
        message: `"${preview}"`,
        actionUrl: `/articles/${id}#comment-${newCmtId}`,
        targetType: 'ARTICLE',
        targetId: targetArticleId,
      });
    }

    const mentionedIds = extractMentionedUserIds(textToSend);
    for (const mentionedUid of mentionedIds) {
      if (notifiedIds.has(mentionedUid)) continue;
      notifiedIds.add(mentionedUid);
      notificationApi.createNotification({
        recipientUserId: mentionedUid,
        type: 'MENTION',
        title: `${authorName} đã nhắc đến bạn trong một bình luận bài viết`,
        message: `"${preview}"`,
        actionUrl: `/articles/${id}#comment-${newCmtId}`,
        targetType: 'ARTICLE',
        targetId: targetArticleId,
      });
    }
  };

  // Tự động cuộn và highlight bình luận khi mở từ thông báo (#comment-xxx)
  useEffect(() => {
    if (isLoading || !location.hash) return;
    const domId = location.hash.replace(/^#/, '');
    if (!domId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedCommentId(domId);
        window.setTimeout(() => setHighlightedCommentId((curr) => (curr === domId ? null : curr)), 3500);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [location.hash, isLoading, comments.length]);

  const tocItems = [
    { id: 'intro', title: '1. Introduction' },
    { id: 'content', title: '2. Content Details' },
  ];

  if (isLoading) {
    return (
      <div className="p-12 text-center text-slate-400 text-xs">
        {t('Loading...')}
      </div>
    );
  }

  if (!article) {
    return (
      <div className="p-12 text-center space-y-4 bg-white rounded-2xl border border-slate-200">
        <h3 className="text-lg font-bold text-slate-800">{t('No data found')}</h3>
        <p className="text-xs text-slate-500">{t("Bài viết này không tồn tại hoặc đã bị gỡ bỏ.")}</p>
        <Link to="/articles" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-blue-700">
          <ArrowLeft className="w-4 h-4" /> {t('Back to Articles')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Liên kết quay lại */}
      <Link to="/articles" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors">
        <ArrowLeft className="w-4 h-4" />  {t("Quay lại danh sách bài viết")}</Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Cột nội dung chính của bài viết */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="overflow-hidden">
            {article.coverImage && !coverImageError ? (
              <div className="h-72 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                <img
                  src={normalizeMediaUrl(article.coverImage)}
                  alt={article.title}
                  className="w-full h-full object-cover"
                  onError={() => setCoverImageError(true)}
                />
                <div className="absolute top-4 left-4 flex gap-2">
                  <Badge variant="purple" size="md">{article.category}</Badge>
                </div>
              </div>
            ) : (
              <div className="px-6 pt-6 sm:px-8 sm:pt-8 flex gap-2">
                <Badge variant="purple" size="md">{article.category}</Badge>
              </div>
            )}

            <CardBody className="p-6 sm:p-8 space-y-6">
              {/* Thông tin đầu bài viết */}
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-600" /> {article.readTimeMinutes}  {t("phút đọc")}</span>
                  {article.isSeries && (
                    <Badge variant="warning" size="sm" icon={<Layers className="w-3 h-3" />}>
                      {t("Series:")} {article.seriesName}
                    </Badge>
                  )}
                  <span>• {formatDisplayDate(article.createdAt)}</span>
                  <span>• {article.viewsCount}  {t("lượt xem")}</span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 leading-tight">
                  {article.title}
                </h1>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                  {article.summary}
                </p>

                {/* Thông tin tác giả và thanh thao tác */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
                  <UserHoverCard
                    userId={article.authorUserId}
                    initialData={{
                      fullName: article.author.fullName,
                      avatarUrl: article.author.avatarUrl,
                      campus: article.author.campus,
                    }}
                  >
                    <div className="flex items-center gap-3 group cursor-pointer">
                      <img src={normalizeMediaUrl(article.author.avatarUrl)} alt={article.author.fullName} className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200 group-hover:ring-2 group-hover:ring-[#0076D1] transition-all" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:underline transition-colors">{article.author.fullName}</span>
                          {(() => {
                            const effectiveRole = isOwnArticle && currentUser?.role ? currentUser.role : article.author.role;
                            return (
                              <>
                                {(article.author as any)?.isExternal ? (
                                  <Badge variant="info" size="sm">{t('Sinh viên ngoài hệ thống')}</Badge>
                                ) : (
                                  <Badge variant={effectiveRole === 'Alumni' ? 'warning' : 'neutral'} size="sm">{t(effectiveRole)}</Badge>
                                )}
                                {!(article.author as any)?.isExternal && effectiveRole !== 'Alumni' && isUserAlumni(article.author) && (
                                  <Badge variant="warning" size="sm" icon={<Award className="w-3 h-3" />}>
                                    Alumni
                                  </Badge>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <div className="text-xs text-slate-400">
                          {article.author.campus ? <span>{article.author.campus}</span> : null}{article.author.major ? <span> • {article.author.major}</span> : null}</div>
                      </div>
                    </div>
                  </UserHoverCard>

                  <div className="flex items-center gap-2">
                    {!isOwnArticle && (
                      <Button
                        size="sm"
                        variant={isFollowingAuthor ? 'secondary' : 'outline'}
                        onClick={handleToggleFollow}
                        disabled={isFollowLoading}
                        leftIcon={isFollowingAuthor ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Plus className="w-3.5 h-3.5" />}
                      >
                        {isFollowingAuthor ? t("Đang theo dõi") : t("Theo dõi")}
                      </Button>
                    )}
                    <div className="inline-flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700 shadow-2xs">
                      <button
                        onClick={() => handleVote('UP')}
                        className={`p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer ${
                          userVote === 'UP' ? 'text-[#0076D1] font-bold bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-400 hover:text-slate-700'
                        }`}
                        title={t('common.upvote', 'Bình chọn tích cực')}
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 px-2 min-w-[20px] text-center">
                        {voteScore}
                      </span>
                      <button
                        onClick={() => handleVote('DOWN')}
                        className={`p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer ${
                          userVote === 'DOWN' ? 'text-rose-600 font-bold bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-400 hover:text-slate-700'
                        }`}
                        title={t('common.downvote', 'Bình chọn tiêu cực')}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                    <Button
                      variant={isBookmarked ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={toggleBookmark}
                      leftIcon={<Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-blue-600 text-blue-600' : ''}`} />}
                    >
                      {isBookmarked ? t("Đã lưu") : t("Lưu")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsShareModalOpen(true)}
                      leftIcon={<Share2 className="w-3.5 h-3.5 text-slate-500" />}
                    >
                      {t("common.share", "Chia sẻ")}
                    </Button>
                    {isArticleOwner && (
                      <>
                        <Button
                          id="btn-edit-article"
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/articles/${article.id}/edit`)}
                          leftIcon={<Edit3 className="w-3.5 h-3.5 text-slate-500" />}
                        >
                          {t('Edit')}
                        </Button>
                        <Button
                          id="btn-delete-article"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDeleteError(null);
                            setShowDeleteArticleModal(true);
                          }}
                          className="text-red-600 hover:bg-red-50"
                          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        >
                          {t('Delete')}
                        </Button>
                      </>
                    )}
                    <ContentActionMenu
                      targetType="ARTICLE"
                      targetId={article.id}
                      targetTitle={article.title}
                      shareUrl={typeof window !== 'undefined' ? window.location.href : ''}
                    />
                  </div>
                </div>
              </div>

              {/* Nội dung chi tiết bài viết */}
              {article.content && article.content.trim().length > 0 ? (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <MarkdownPreview content={article.content} />
                </div>
              ) : (
                <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                  <p>{article.summary}</p>
                  <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 text-xs text-slate-600 dark:text-slate-300">
                    {t('articles.noContentFallback', 'Bài viết đang cập nhật nội dung chi tiết. Sinh viên có thể để lại bình luận hoặc trao đổi trực tiếp với tác giả bên dưới.')}
                  </div>
                </div>
              )}

              {/* Danh sách thẻ (Tags) */}
              <div className="flex flex-wrap gap-1.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                {(article.tags || []).map((t: string) => (
                  <span key={t} className="text-xs font-semibold px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    #{t}
                  </span>
                ))}
              </div>
            </CardBody>
          </Card>

          {/* Thanh chuyển nhanh Bài trước / Bài tiếp theo nếu bài viết thuộc một Series */}
          <SeriesSidebarCard currentType="ARTICLE" currentId={article.id} variant="footer" />

          {/* Khu vực bình luận và thảo luận */}
          <Card>
            <CardHeader>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                <span>{t('Conversation & Updates')} ({comments.length})</span>
              </h3>
            </CardHeader>
            <CardBody className="p-6 space-y-5">
              {/* Form thêm bình luận mới (hỗ trợ @Mention gắn thẻ bạn bè) */}
              <form onSubmit={handleAddComment} className="space-y-3">
                <MentionInput
                  placeholder={t("Viết nhận xét, đặt câu hỏi cho tác giả bài viết... (gõ @ để gắn thẻ bạn bè)")}
                  rows={3}
                  value={commentText}
                  onChange={setCommentText}
                  onSubmit={() => handleAddComment()}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!commentText.trim()}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    {t('Send Reply')}
                  </Button>
                </div>
              </form>

              {/* Danh sách bình luận */}
              <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                {comments.map((cmt) => {
                  const isCmtAuthor = Boolean(
                    currentUser && (
                      (cmt.author?.id && (
                        String(currentUser.id) === String(cmt.author.id) ||
                        String(currentUser.id).replace(/\D/g, '') === String(cmt.author.id).replace(/\D/g, '')
                      )) ||
                      (currentUser.fullName && cmt.author?.fullName && currentUser.fullName.trim().toLowerCase() === cmt.author.fullName.trim().toLowerCase())
                    )
                  );
                  return (
                    <div
                      key={cmt.id}
                      id={`comment-${cmt.id}`}
                      className={`scroll-mt-24 flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 transition-all duration-500 ${
                        highlightedCommentId === `comment-${cmt.id}` ? 'ring-2 ring-[#0076D1] bg-blue-50/70 dark:bg-blue-950/40' : ''
                      }`}
                    >
                      <img src={cmt.author.avatarUrl} alt={cmt.author.fullName} className="w-8 h-8 rounded-full object-cover shrink-0" />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{cmt.author.fullName}</span>
                            <Badge variant="neutral" size="sm">{cmt.author.campus}</Badge>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400">{formatDate(cmt.createdAt)}</span>
                            <ContentActionMenu
                              targetType="OTHER"
                              targetId={cmt.id}
                              targetTitle={t("Bình luận của {p0}", undefined, { p0: cmt.author?.fullName || 'Sinh viên' })}
                              shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/articles/${id}#comment-${cmt.id}`}
                              isOwner={isArticleOwner || isCmtAuthor}
                              canHide={isArticleOwner}
                              isHidden={hiddenCommentIds.has(cmt.id)}
                              onHide={() => toggleHideComment(cmt.id)}
                              hideLabel={t('articles.hideComment', 'Ẩn bình luận')}
                              onDelete={() => setComments(prev => prev.filter(c => c.id !== cmt.id))}
                              deleteLabel={t('articles.deleteComment', 'Xóa bình luận')}
                              canEdit={isCmtAuthor}
                            />
                          </div>
                        </div>
                        {hiddenCommentIds.has(cmt.id) ? (
                          <p className="text-xs text-amber-600 dark:text-amber-400 italic bg-amber-50/60 dark:bg-amber-950/30 p-2 rounded-lg border border-dashed border-amber-200 dark:border-amber-900/60">
                            {t('articles.commentHidden', 'Bình luận này đã bị ẩn bởi chủ bài viết')}
                          </p>
                        ) : (
                          <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            <MentionText text={cmt.content} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Cột bên phải: Ưu tiên hiển thị Series lên đầu nếu bài thuộc Series, sau đó đến Mục lục & Hồ sơ tác giả */}
        <div className="space-y-5 sticky top-20">
          {/* Điều hướng danh sách bài trong Series (tự động nhận diện ngay cả khi không có ?seriesId=) */}
          <SeriesSidebarCard currentType="ARTICLE" currentId={article.id} variant="sidebar" />

          {/* Mục lục bài viết */}
          <Card>
            <CardHeader className="p-4 pb-2.5">
              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ListFilter className="w-4 h-4 text-blue-600" />
                <span>{t('Table of Contents')}</span>
              </h4>
            </CardHeader>
            <CardBody className="p-4 pt-0 space-y-1.5 text-xs">
              {tocItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="block py-1.5 px-2 rounded-lg text-slate-600 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors font-medium"
                >
                  {item.title}
                </a>
              ))}
            </CardBody>
          </Card>

          {/* Thẻ hồ sơ tác giả */}
          <Card>
            <CardBody className="p-5 text-center space-y-3">
              <img
                src={normalizeMediaUrl(article.author.avatarUrl)}
                alt={article.author.fullName}
                className="w-16 h-16 rounded-2xl mx-auto object-cover ring-2 ring-blue-500/30"
              />
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">{article.author.fullName}</h4>
                <p className="text-xs text-slate-400 font-medium">
                  {t(isOwnArticle && currentUser?.role ? currentUser.role : article.author.role)}{article.author.campus ? ` • ${article.author.campus}` : ""}
                  {(isOwnArticle && currentUser?.role ? currentUser.role : article.author.role) !== 'Alumni' && isUserAlumni(article.author) ? " • Alumni" : ""}
                </p>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {authorStats.bio || article.author.bio || t("Thành viên đóng góp kiến thức và kinh nghiệm cho cộng đồng sinh viên FHub.")}
              </p>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-around text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">{authorStats.articlesCount}</div>
                  <div className="text-[10px] text-slate-400">{t('Articles')}</div>
                </div>
                <div>
                  <div className="font-bold text-blue-600">{authorStats.karma.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-400">{t("Karma")}</div>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">{authorStats.followersCount.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-400">{t('Followers')}</div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Modal xác nhận xóa bài viết */}
      {showDeleteArticleModal && article && (
        <div id="modal-delete-article" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("Xóa Bài Viết Kỹ Thuật")}</h3>
                <p className="text-xs text-slate-500">{t("Xác nhận xóa vĩnh viễn")}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Bạn có chắc chắn muốn xóa bài viết")} <strong>"{article.title}"</strong>{t("? Toàn bộ nội dung, lượt thích và thảo luận sẽ bị xóa vĩnh viễn khỏi nền tảng.")}</p>

            {deleteError && (
              <div role="alert" className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isDeletingArticle}
                onClick={() => setShowDeleteArticleModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
              >
                {t("Hủy")}</button>
              <button
                id="btn-confirm-delete-article"
                type="button"
                disabled={isDeletingArticle}
                onClick={async () => {
                  if (isDeletingArticle) return;
                  setIsDeletingArticle(true);
                  setDeleteError(null);
                  try {
                    const numId = Number((id || '').replace(/\D/g, ''));
                    if (numId) {
                      await articleApi.deleteArticle(numId, article.version);
                      invalidateSeriesCache();
                    }
                    setShowDeleteArticleModal(false);
                    navigate('/articles');
                  } catch (err: any) {
                    console.error('Failed to delete article:', err);
                    setDeleteError(err?.response?.data?.message || err?.message || t('Không thể xóa bài viết. Vui lòng thử lại.'));
                  } finally {
                    setIsDeletingArticle(false);
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-xs disabled:opacity-50"
              >
                {isDeletingArticle ? t("Đang xóa...") : t("Xác nhận xóa")}</button>
            </div>
          </div>
        </div>
      )}
      <SocialShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        title={article?.title || ''}
        url={typeof window !== 'undefined' ? window.location.href : `/articles/${id}`}
        description={article?.summary || ''}
      />
    </div>
  );
};
