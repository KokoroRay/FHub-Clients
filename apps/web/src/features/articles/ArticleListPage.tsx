import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Heart,
  Bookmark,
  Eye,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Layers,
  Share2,
  Check,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SeriesModal } from './SeriesModal';
import { normalizeMediaUrl } from '../../utils/mediaUtils';
import { Article, Series, TechArticle } from '../../types';
import { articleApi, seriesApi } from '../../services/api/contentApi';
import { voteApi, bookmarkApi, profileApi, notificationApi } from '../../services/api/studentApi';
import { ContentActionMenu } from '../../components/common/ContentActionMenu';
import { UserHoverCard } from '../../components/common/UserHoverCard';
import { SocialShareModal } from '../../components/common/SocialShareModal';
import { useLanguage } from '../../context/LanguageContext';
import {
  loadAllSemanticTags,
  getSemanticTagMap,
  resolveTagNames,
  resolveCategoryFromTags,
  FALLBACK_ALL_TAGS,
  SemanticTagItem,
} from '../../utils/tagUtils';

// Trang danh sách bài viết và bộ sưu tập Series, hỗ trợ tìm kiếm, lọc, sắp xếp, bookmark và vote
export const ArticleListPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { locale, t } = useLanguage();
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [shareModalData, setShareModalData] = useState<{ isOpen: boolean; title: string; url: string; description?: string } | null>(null);
  const [deletingArticle, setDeletingArticle] = useState<Article | null>(null);

  // Sao chép liên kết bài viết vào clipboard
  const handleShare = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const numId = Number(id.replace(/\D/g, '')) || id;
    const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/articles/${numId}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedShareId(id);
      setTimeout(() => setCopiedShareId(null), 2000);
    }
  };

  // Xóa bài viết và cập nhật danh sách hiển thị
  const handleDeleteArticle = async (id: string | number) => {
    const numId = Number(String(id).replace(/\D/g, ''));
    if (numId) {
      try {
        await articleApi.deleteArticle(numId);
      } catch (err) {
        console.warn('Failed to delete article:', err);
      }
    }
    setApiArticles((prev) => prev.filter((a) => String(a.id) !== String(id) && Number(String(a.id).replace(/\D/g, '')) !== numId));
  };
  const [activeTab, setActiveTab] = useState<'articles' | 'series'>('articles');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'views'>('newest');
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarkMap, setBookmarkMap] = useState<Map<string, number | string>>(new Map());
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [likeScores, setLikeScores] = useState<Record<string, number>>({});
  const [isSeriesModalOpen, setIsSeriesModalOpen] = useState(false);
  const [apiArticles, setApiArticles] = useState<Article[]>([]);
  const [allTags, setAllTags] = useState<SemanticTagItem[]>(FALLBACK_ALL_TAGS);
  const [isLoading, setIsLoading] = useState(false);

  // Tải toàn bộ semantic tag từ DB khi mount
  useEffect(() => {
    let isMounted = true;
    loadAllSemanticTags().then((tags) => {
      if (isMounted && tags && tags.length > 0) {
        setAllTags(tags);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Tải danh sách bài viết theo từ khóa tìm kiếm và đồng bộ hồ sơ tác giả, bookmark, vote
  useEffect(() => {
    const fetchArticles = async () => {
      setIsLoading(true);
      try {
        const res = await articleApi.getArticles({
          search: searchQuery.trim() || undefined,
          pageSize: 50,
        });
        if (res && res.items) {
          const tagMap = getSemanticTagMap(allTags);
          const mapped: Article[] = res.items.map((item) => {
            const tags = resolveTagNames(item.semanticTagIds, tagMap);
            if (tags.length === 0) {
              tags.push(t("Chia sẻ kinh nghiệm"), t("Học thuật"));
            }
            const category = resolveCategoryFromTags(item.semanticTagIds, tagMap) || tags[0] || t("Học thuật & Trải nghiệm");

            return {
              id: String(item.articleId),
              title: item.title,
              summary: item.summary || item.title,
              content: '',
              coverImage: normalizeMediaUrl(item.coverImageUrl),
              category,
              tags,
              authorUserId: item.authorUserId,
              authorStaffId: item.authorStaffId,
              author: {
                id: String(item.authorUserId || item.authorStaffId || 1),
                fullName: item.authorStaffId
                  ? 'FPT Faculty Staff'
                  : (item.authorUserId && currentUser?.id && String(item.authorUserId) === String(currentUser.id)
                      ? (currentUser.fullName || 'Bạn')
                      : (item as any).authorDisplayName || (item as any).authorName || `Sinh viên FHub (#${item.authorUserId || ''})`),
                role: item.authorStaffId
                  ? 'Staff'
                  : (item.authorUserId && currentUser?.id && String(item.authorUserId) === String(currentUser.id)
                      ? (currentUser.role || 'Student')
                      : 'Student'),
                avatarUrl: (item as any).authorAvatarUrl || '',
              },
              likesCount: 0,
              bookmarksCount: 0,
              viewsCount: 0,
              readTimeMinutes: Math.max(2, Math.ceil((item.summary || item.title).length / 120)),
              createdAt: item.createdAt || new Date().toISOString(),
            };
          });
          setApiArticles(mapped);

          // Tải bất đồng bộ hồ sơ tác giả theo lô
          const authorIds = Array.from(
            new Set(
              res.items
                .filter((item: any) => item.authorUserId && item.authorUserId !== Number(currentUser?.id))
                .map((item: any) => Number(item.authorUserId))
            )
          );
          if (authorIds.length > 0) {
            Promise.all([
              Promise.allSettled(authorIds.map((id) => profileApi.getProfile(id))),
              Promise.allSettled(authorIds.map((id) => profileApi.getUserRoleInfo(id))),
            ]).then(([profileResults, roleResults]) => {
              const profileMap: Record<number, { fullName?: string; avatarUrl?: string; role?: TechArticle['author']['role'] }> = {};
              authorIds.forEach((uid, idx) => {
                const pRes = profileResults[idx];
                const rRes = roleResults[idx];
                const val = pRes?.status === 'fulfilled' ? pRes.value : null;
                const roleInfo = rRes?.status === 'fulfilled' ? rRes.value : null;
                if (val || roleInfo) {
                  profileMap[uid] = {
                    fullName: val?.displayName || val?.fullName || undefined,
                    avatarUrl: val?.avatarUrl ? normalizeMediaUrl(val.avatarUrl) : undefined,
                    role: roleInfo?.role,
                  };
                }
              });
              if (Object.keys(profileMap).length > 0) {
                setApiArticles((prev) =>
                  prev.map((art) => {
                    const aId = Number(art.authorUserId);
                    if (aId && profileMap[aId]) {
                      return {
                        ...art,
                        author: {
                          ...art.author,
                          fullName: profileMap[aId].fullName || art.author.fullName,
                          avatarUrl: profileMap[aId].avatarUrl || art.author.avatarUrl,
                          role: art.authorStaffId ? 'Staff' : (profileMap[aId].role || art.author.role),
                        },
                      };
                    }
                    return art;
                  })
                );
              }
            }).catch(() => {});
          }

          // Đồng bộ trạng thái bookmark và lượt vote từ interaction service
          try {
            const [bList, myVotes] = await Promise.all([
              bookmarkApi.getBookmarks('Article'),
              voteApi.getMyVotes(),
            ]);
            const bMap = new Map<string, number | string>();
            bList.forEach((b) => {
              bMap.set(String(b.targetId), b.id);
            });
            setBookmarkMap(bMap);
            setBookmarkedIds(new Set(Array.from(bMap.keys())));

            const liked = new Set<string>();
            myVotes.forEach((v) => {
              if (v.targetType === 'ARTICLE' && v.voteValue === 1) {
                liked.add(String(v.targetId));
              }
            });
            setLikedIds(liked);

            Promise.allSettled(
              res.items.map(async (art: any) => {
                const aId = String(art.articleId || art.id);
                const stats = await voteApi.getStats('ARTICLE', aId);
                return { aId, score: stats.score };
              })
            ).then((results) => {
              setLikeScores((prev) => {
                const next = { ...prev };
                results.forEach((r: any) => {
                  if (r.status === 'fulfilled' && r.value) {
                    next[r.value.aId] = r.value.score;
                  }
                });
                return next;
              });
            });
          } catch {}
        }
      } catch (err) {
        setApiArticles([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchArticles();
  }, [searchQuery]);

  const allArticles = apiArticles;

  const [seriesList, setSeriesList] = useState<Series[]>([]);

  // Tải danh sách bộ sưu tập Series theo từ khóa tìm kiếm và đồng bộ tên + avatar tác giả thật
  useEffect(() => {
    let isMounted = true;
    const fetchSeries = async () => {
      try {
        const res = await seriesApi.getSeriesList({
          search: searchQuery.trim() || undefined,
          pageSize: 20,
        });
        if (isMounted) {
          const items = res?.items || [];
          const mapped: Series[] = items.map((item) => {
            const isMe = currentUser?.id && String(item.authorUserId) === String(currentUser.id);
            return {
              id: String(item.seriesId),
              title: item.title,
              description: item.description || '',
              author: {
                id: String(item.authorUserId),
                fullName:
                  (isMe ? currentUser.fullName : '') ||
                  (item as any).authorDisplayName ||
                  (item as any).authorName ||
                  `Sinh viên FHub (#${item.authorUserId})`,
                avatarUrl: (isMe ? normalizeMediaUrl(currentUser.avatarUrl) : '') || normalizeMediaUrl((item as any).authorAvatarUrl || ''),
              },
              itemCount: item.itemCount || 0,
              items: [],
              createdAt: item.createdAt,
              updatedAt: item.updatedAt,
            };
          });
          setSeriesList(mapped);

          // Tải thông tin public profile (displayName + avatarUrl) cho tất cả tác giả Series
          const authorIds = Array.from(
            new Set(items.map((it) => Number(it.authorUserId)).filter((id) => !isNaN(id) && id > 0))
          );
          if (authorIds.length > 0) {
            Promise.allSettled(authorIds.map((uid) => profileApi.getProfile(uid)))
              .then((results) => {
                if (!isMounted) return;
                const profileMap: Record<number, { fullName: string; avatarUrl: string }> = {};
                results.forEach((r, idx) => {
                  if (r.status === 'fulfilled' && r.value) {
                    const val = r.value;
                    profileMap[authorIds[idx]] = {
                      fullName: val.displayName || val.fullName || `Sinh viên FHub (#${authorIds[idx]})`,
                      avatarUrl: normalizeMediaUrl(val.avatarUrl || ''),
                    };
                  }
                });
                if (Object.keys(profileMap).length > 0) {
                  setSeriesList((prev) =>
                    prev.map((s) => {
                      const uid = Number(s.author.id);
                      if (uid && profileMap[uid]) {
                        return {
                          ...s,
                          author: {
                            ...s.author,
                            fullName: profileMap[uid].fullName,
                            avatarUrl: profileMap[uid].avatarUrl || s.author.avatarUrl,
                          },
                        };
                      }
                      return s;
                    })
                  );
                }
              })
              .catch(() => {});
          }
        }
      } catch (err) {
        if (isMounted) setSeriesList([]);
      }
    };
    fetchSeries();
    return () => { isMounted = false; };
  }, [searchQuery, currentUser?.id, currentUser?.fullName, currentUser?.avatarUrl]);

  // Thêm hoặc gỡ bookmark bài viết với cập nhật lạc quan (optimistic update)
  const toggleBookmark = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const isBookmarked = bookmarkedIds.has(id);
    const existingBookmarkId = bookmarkMap.get(id);

    if (isBookmarked && existingBookmarkId) {
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      try {
        await bookmarkApi.removeBookmark(existingBookmarkId);
        setBookmarkMap((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      } catch (err) {
        console.warn('Failed to remove bookmark:', err);
      }
    } else {
      setBookmarkedIds((prev) => new Set(prev).add(id));
      const numId = Number(id.replace(/\D/g, '')) || 1;
      try {
        const res = await bookmarkApi.addBookmark('Article', numId);
        const bId = res?.bookmark_id ?? res?.data?.bookmark_id ?? res?.id ?? Date.now();
        setBookmarkMap((prev) => new Map(prev).set(id, bId));
      } catch (err) {
        console.warn('Failed to add bookmark:', err);
      }
    }
  };

  // Bật/tắt lượt thích (upvote) bài viết và gửi thông báo cho tác giả
  const toggleLike = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const isLiked = likedIds.has(id);
    const numId = Number(id.replace(/\D/g, ''));
    if (!numId) return;

    setLikedIds((prev) => {
      const next = new Set(prev);
      if (isLiked) next.delete(id);
      else next.add(id);
      return next;
    });
    setLikeScores((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (isLiked ? -1 : 1),
    }));

    try {
      if (isLiked) {
        await voteApi.removeVote('ARTICLE', numId);
      } else {
        await voteApi.vote({
          target_type: 'ARTICLE',
          target_id: numId,
          vote_value: 1,
        });
      }
      const stats = await voteApi.getStats('ARTICLE', numId);
      setLikeScores((prev) => ({ ...prev, [id]: Math.max(0, stats.upvotes ?? stats.score) }));
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (stats.myVoteValue === 1) next.add(id);
        else next.delete(id);
        return next;
      });

      if (!isLiked) {
        const targetArt = allArticles.find((a) => a.id === id);
        const authorId = (targetArt as any)?.authorUserId || targetArt?.author?.id;
        if (authorId && String(authorId) !== String(currentUser?.id)) {
          const senderName =
            currentUser?.fullName || (currentUser as any)?.displayName || t('common.peerStudent', 'Một bạn học');
          notificationApi.createNotification({
            recipientUserId: Number(authorId),
            type: 'UPVOTE',
            title: `${senderName} đã upvote bài viết của bạn`,
            message: `"${(targetArt?.title || '').slice(0, 80)}..."`,
            actionUrl: `/articles/${numId}`,
            targetType: 'ARTICLE',
            targetId: numId,
          });
        }
      }
    } catch (err) {
      console.warn('Failed to vote article:', err);
    }
  };

  const categories = useMemo(() => {
    return ['ALL', ...allTags.map((t) => t.name)];
  }, [allTags]);

  // Lọc và sắp xếp danh sách bài viết theo chuyên mục, từ khóa và tiêu chí sắp xếp
  const filteredArticles = allArticles
    .filter((art: Article) => {
      const matchCat =
        selectedCategory === 'ALL' ||
        (art.category && art.category.toLowerCase() === selectedCategory.toLowerCase()) ||
        (art.tags && art.tags.some((t) => t.toLowerCase() === selectedCategory.toLowerCase()));
      const matchSearch =
        art.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        art.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (art.tags && art.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())));
      return matchCat && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'popular') return (b.likesCount || 0) - (a.likesCount || 0);
      if (sortBy === 'views') return (b.viewsCount || 0) - (a.viewsCount || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const filteredSeries = seriesList.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang và nút tạo mới */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-[#181C22] dark:text-slate-100 tracking-tight">
              {t('Articles & Knowledge')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#0076D1] border border-blue-100">
              {activeTab === 'articles' ? `${filteredArticles.length} ${t('articles.countLabel', 'Articles')}` : `${filteredSeries.length} ${t('articles.seriesCountLabel', 'Series')}`}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#404753] dark:text-slate-400 mt-1">
            {t('articles.subtitle', 'Tổng hợp bài viết học thuật, kinh nghiệm học tập FPTU, tài liệu & hướng dẫn đa chuyên ngành.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'series' ? (
            <button
              onClick={() => setIsSeriesModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-[#005DA7] transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Create Series')}</span>
            </button>
          ) : (
            <Link
              to="/articles/create"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0076D1] hover:bg-[#005DA7] transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Create Article')}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Thanh tìm kiếm, chuyển tab và bộ lọc */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs p-3.5 space-y-3">
        {/* Ô tìm kiếm và bộ chuyển tab Bài viết / Series */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('articles.searchPlaceholder', 'Tìm bài viết theo tiêu đề, tóm tắt, môn học, kỹ năng hoặc chuyên ngành...')}
              className="w-full bg-[#F8F9FF] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0076D1]/20 focus:border-[#0076D1]"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg shrink-0 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('articles')}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'articles'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {t('All Articles')}
            </button>
            <button
              onClick={() => setActiveTab('series')}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'series'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {t('Series Collections')} ({seriesList.length})
            </button>
          </div>
        </div>

        {/* Hàng bộ lọc chuyên mục và sắp xếp */}
        {activeTab === 'articles' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Bộ lọc chuyên mục */}
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? t('articles.allTagsOrCategories', 'Tất cả chủ đề & thẻ') : t(c)}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>

            {/* Bộ lọc sắp xếp */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0076D1] cursor-pointer"
              >
                <option value="newest">{t('Sort: Newest First')}</option>
                <option value="popular">{t('Sort: Most Popular')}</option>
                <option value="views">{t('Sort: Most Read')}</option>
              </select>
              <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Lưới danh sách bài viết 2 cột */}
      {activeTab === 'articles' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredArticles.length === 0 ? (
            <div className="col-span-2 p-12 text-center text-slate-400 text-xs bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              {t('No articles found matching your criteria.')}
            </div>
          ) : (
            filteredArticles.map((art) => {
              const isBookmarked = bookmarkedIds.has(art.id) || art.isBookmarked;
              const isLiked = likedIds.has(art.id) || art.isLiked;
              const currentUserId = currentUser?.id || (currentUser as any)?.userId;
              const artAuthorId = art.authorUserId || art.author?.id;
              const isOwner = Boolean(
                (artAuthorId && currentUserId && (
                  String(artAuthorId) === String(currentUserId) ||
                  (String(artAuthorId).replace(/\D/g, '') !== '' && String(artAuthorId).replace(/\D/g, '') === String(currentUserId).replace(/\D/g, ''))
                )) ||
                currentUser?.role === 'Admin'
              );


              return (
                <div
                  key={art.id}
                  className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all"
                >
                  <div className="space-y-3">
                    {/* Nhãn chuyên mục và ngày đăng */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#0076D1] border border-blue-100">
                        {t(art.category || 'Development')}
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {new Date(art.createdAt).toLocaleDateString(locale, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    {/* Tiêu đề và tóm tắt bài viết */}
                    <div>
                      <Link
                        to={`/articles/${art.id}`}
                        className="font-bold text-base text-[#181C22] hover:text-[#0076D1] transition-colors line-clamp-2 block leading-snug"
                      >
                        {art.title}
                      </Link>
                      <p className="text-xs text-[#404753] line-clamp-2 mt-1 leading-relaxed">
                        {art.summary}
                      </p>
                    </div>
                  </div>

                  {/* Thông tin tác giả và chân thẻ bài viết */}
                  <div className="pt-4 border-t border-slate-100 mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      {/* Thông tin tác giả */}
                      <UserHoverCard
                        userId={art.author.id}
                        initialData={{
                          fullName: art.author.fullName,
                          avatarUrl: art.author.avatarUrl,
                        }}
                      >
                        <div className="flex items-center gap-2 group cursor-pointer">
                          {art.author.avatarUrl ? (
                            <img
                              src={art.author.avatarUrl}
                              alt={art.author.fullName}
                              className="w-7 h-7 rounded-full object-cover group-hover:ring-1 group-hover:ring-[#0076D1] transition-all"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs group-hover:ring-1 group-hover:ring-[#0076D1] transition-all">
                              {art.author.fullName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-800 line-clamp-1 group-hover:text-[#0076D1] dark:group-hover:text-blue-400 group-hover:underline transition-colors">
                              {t(art.author.fullName)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {t(art.author.role || 'Student')}
                            </div>
                          </div>
                        </div>
                      </UserHoverCard>

                      {/* Lượt xem và lượt thích */}
                      <div className="flex items-center gap-3 text-slate-500 font-semibold">
                        <span className="flex items-center gap-1" title={t("Views")}>
                          <Eye className="w-3.5 h-3.5 text-slate-400" />
                          <span>{art.viewsCount || 0}</span>
                        </span>
                        <button
                          onClick={(e) => toggleLike(art.id, e)}
                          className={`flex items-center gap-1 transition-colors cursor-pointer ${
                            isLiked ? 'text-rose-500' : 'text-slate-500 hover:text-rose-500'
                          }`}
                          title={t("Like")}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`}
                          />
                          <span>{likeScores[art.id] ?? (art.likesCount || 0)}</span>
                        </button>
                      </div>
                    </div>

                    {/* Các nút thao tác ở chân thẻ */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <Link
                        to={`/articles/${art.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0076D1] hover:text-[#005DA7] transition-colors"
                      >
                        <span>{t('articles.readArticle', 'Read Article')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => toggleBookmark(art.id, e)}
                          title={isBookmarked ? t('common.saved', 'Đã lưu') : t('common.bookmark', 'Lưu')}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              isBookmarked ? 'fill-[#0076D1] text-[#0076D1]' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShareModalData({
                              isOpen: true,
                              title: art.title,
                              url: `/articles/${art.id}`,
                              description: art.summary,
                            });
                          }}
                          title={t('common.share', 'Chia sẻ')}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#0076D1] hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>


                        <ContentActionMenu
                          targetType="ARTICLE"
                          targetId={art.id}
                          targetTitle={art.title}
                          shareUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/articles/${art.id}`}
                          isOwner={isOwner}
                          onDelete={() => handleDeleteArticle(art.id)}
                          deleteLabel={t('articles.deleteArticle', 'Xóa bài viết')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Danh sách bộ sưu tập Series */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredSeries.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    {t("Series Collection")}</span>
                  <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {s.itemCount} {t('articles.countLabel', 'Articles')}
                  </span>
                </div>

                <div>
                  <Link
                    to={`/series/${s.id}`}
                    className="font-bold text-base text-[#181C22] hover:text-[#0076D1] transition-colors line-clamp-1 block leading-snug"
                  >
                    {s.title}
                  </Link>
                  <p className="text-xs text-[#404753] line-clamp-2 mt-1 leading-relaxed">
                    {s.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {s.author.avatarUrl ? (
                    <img
                      src={normalizeMediaUrl(s.author.avatarUrl)}
                      alt={s.author.fullName}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-bold text-[11px] flex items-center justify-center ring-1 ring-purple-200/80 dark:ring-purple-800 shrink-0">
                      {(s.author.fullName || 'F').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{s.author.fullName}</span>
                </div>

                <Link
                  to={`/series/${s.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0076D1] hover:text-[#005DA7] transition-colors"
                >
                  <span>{t("Explore Series")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal tạo mới Series */}
      <SeriesModal
        isOpen={isSeriesModalOpen}
        onClose={() => setIsSeriesModalOpen(false)}
        onSaved={(newSeries: Series) => {
          setSeriesList([newSeries, ...seriesList]);
          setIsSeriesModalOpen(false);
        }}
      />
    </div>
  );
};
