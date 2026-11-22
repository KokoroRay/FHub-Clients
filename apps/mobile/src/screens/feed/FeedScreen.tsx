import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
  Share,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { articleApi, questionApi, workflowApi } from '../../services/api/contentApi';
import {
  bookmarkApi,
  profileApi,
  studentReputationApi,
  voteApi,
} from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import {
  extractApiError,
  extractImagesFromContent,
  formatRelativeTime,
  getInitials,
  stripHtmlAndMarkdown,
} from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type SourceTab = 'ALL' | 'QUESTION' | 'ARTICLE' | 'WORKFLOW';
type SortMode = 'newest' | 'popular' | 'unanswered';

interface UnifiedFeedItem {
  key: string;
  type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW';
  id: number;
  title: string;
  excerpt: string;
  authorName: string;
  createdAt: string;
  coverImageUrl?: string;
  upvotes: number;
  commentsCount: number;
  viewsCount: number;
  hasBestAnswer?: boolean;
  stepCount?: number;
}

export const FeedScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { currentUser } = useAuth();

  const [sourceTab, setSourceTab] = useState<SourceTab>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [votedMap, setVotedMap] = useState<Record<string, 1 | -1 | null>>({});

  // Live profile & reputation data so user banner is 100% accurate
  const profileQuery = useQuery({
    queryKey: ['my-profile', currentUser?.userId],
    queryFn: () => profileApi.getProfile(currentUser!.userId),
    enabled: Boolean(currentUser?.userId),
  });

  const repQuery = useQuery({
    queryKey: ['my-reputation', currentUser?.userId],
    queryFn: () => studentReputationApi.getAccount(currentUser!.userId),
    enabled: Boolean(currentUser?.userId),
  });

  const questionsQuery = useQuery({
    queryKey: ['feed-questions'],
    queryFn: () => questionApi.getQuestions({ pageNumber: 1, pageSize: 15 }),
  });

  const articlesQuery = useQuery({
    queryKey: ['feed-articles'],
    queryFn: () => articleApi.getArticles({ pageNumber: 1, pageSize: 10, status: 'PUBLISHED' }),
  });

  const workflowsQuery = useQuery({
    queryKey: ['feed-workflows'],
    queryFn: () => workflowApi.getWorkflows({ pageNumber: 1, pageSize: 10 }),
  });

  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks'],
    queryFn: () => bookmarkApi.getBookmarks(),
  });

  const liveProfile = profileQuery.data;
  const displayName =
    liveProfile?.displayName || liveProfile?.fullName || currentUser?.fullName || 'Sinh viên FHub';
  const avatarUrl = liveProfile?.avatarUrl || currentUser?.avatarUrl;
  const studentCode = liveProfile?.studentCode || currentUser?.studentId;
  const campus = liveProfile?.campusCode || currentUser?.campus;
  const major = liveProfile?.majorCode || currentUser?.majorCode;
  const karma =
    repQuery.data?.karma_points ??
    repQuery.data?.karma ??
    repQuery.data?.totalKarma ??
    liveProfile?.karma ??
    currentUser?.karma ??
    0;

  const bookmarkedLookup = useMemo(() => {
    const map = new Map<string, string>();
    (bookmarksQuery.data || []).forEach((b) => {
      map.set(`${b.targetType.toUpperCase()}_${b.targetId}`, b.bookmarkId);
    });
    return map;
  }, [bookmarksQuery.data]);

  const voteMutation = useMutation({
    mutationFn: async (vars: { type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW'; id: number; value: 1 | -1 }) => {
      const key = `${vars.type}_${vars.id}`;
      if (votedMap[key] === vars.value) {
        await voteApi.removeVote(vars.type, vars.id);
        return { key, next: null as null };
      }
      await voteApi.vote({ target_type: vars.type, target_id: vars.id, vote_value: vars.value });
      return { key, next: vars.value };
    },
    onSuccess: ({ key, next }) => {
      setVotedMap((prev) => ({ ...prev, [key]: next }));
      queryClient.invalidateQueries({ queryKey: ['feed-questions'] });
    },
    onError: (err) => {
      toast.error('Không thể bình chọn', extractApiError(err));
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (vars: { type: 'QUESTION' | 'ARTICLE' | 'WORKFLOW'; id: number }) => {
      const existingId = bookmarkedLookup.get(`${vars.type}_${vars.id}`);
      if (existingId) {
        await bookmarkApi.removeBookmark(existingId);
        return false;
      }
      await bookmarkApi.addBookmark(vars.type, vars.id);
      return true;
    },
    onSuccess: (added) => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success(added ? 'Đã lưu vào đánh dấu' : 'Đã bỏ lưu');
    },
    onError: (err) => {
      toast.error('Không thể lưu mục này', extractApiError(err));
    },
  });

  const unifiedItems = useMemo<UnifiedFeedItem[]>(() => {
    const list: UnifiedFeedItem[] = [];

    if (sourceTab === 'ALL' || sourceTab === 'QUESTION') {
      (questionsQuery.data?.items || []).forEach((q) => {
        const embeddedImgs = extractImagesFromContent(q.body);
        list.push({
          key: `QUESTION_${q.questionId}`,
          type: 'QUESTION',
          id: q.questionId,
          title: q.title,
          excerpt: stripHtmlAndMarkdown(q.body),
          authorName: q.isAnonymous ? 'Ẩn danh' : q.authorDisplayName || `Thành viên #${q.authorUserId || ''}`,
          createdAt: q.createdAt,
          coverImageUrl: embeddedImgs[0],
          upvotes: (q.upvoteCount || 0) - (q.downvoteCount || 0),
          commentsCount: q.answerCount || 0,
          viewsCount: q.viewCount || 0,
          hasBestAnswer: q.hasBestAnswer,
        });
      });
    }

    if (sourceTab === 'ALL' || sourceTab === 'ARTICLE') {
      (articlesQuery.data?.items || []).forEach((a) => {
        const fallbackImg = extractImagesFromContent(a.content)[0];
        list.push({
          key: `ARTICLE_${a.articleId}`,
          type: 'ARTICLE',
          id: a.articleId,
          title: a.title,
          excerpt: stripHtmlAndMarkdown(a.summary || a.content || ''),
          authorName: a.authorDisplayName || `Tác giả #${a.authorUserId || ''}`,
          createdAt: a.publishedAt || a.createdAt,
          coverImageUrl: a.coverImageUrl || fallbackImg,
          upvotes: a.upvoteCount || 0,
          commentsCount: 0,
          viewsCount: a.viewCount || 0,
        });
      });
    }

    if (sourceTab === 'ALL' || sourceTab === 'WORKFLOW') {
      (workflowsQuery.data?.items || []).forEach((w) => {
        list.push({
          key: `WORKFLOW_${w.workflowId}`,
          type: 'WORKFLOW',
          id: w.workflowId,
          title: w.title,
          excerpt: stripHtmlAndMarkdown(w.summary || ''),
          authorName: `Tác giả #${w.authorUserId}`,
          createdAt: w.publishedAt || w.createdAt,
          upvotes: 0,
          commentsCount: 0,
          viewsCount: 0,
          stepCount: w.stepCount,
        });
      });
    }

    let filtered = list;
    if (sortMode === 'unanswered') {
      filtered = list.filter((item) => item.type === 'QUESTION' && item.commentsCount === 0);
    }

    return [...filtered].sort((a, b) => {
      if (sortMode === 'popular') {
        return b.upvotes + b.viewsCount - (a.upvotes + a.viewsCount);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [questionsQuery.data, articlesQuery.data, workflowsQuery.data, sourceTab, sortMode]);

  const isLoading =
    questionsQuery.isLoading && articlesQuery.isLoading && workflowsQuery.isLoading;
  const isError =
    questionsQuery.isError && articlesQuery.isError && workflowsQuery.isError;
  const isRefreshing =
    questionsQuery.isRefetching || articlesQuery.isRefetching || workflowsQuery.isRefetching;

  const onRefresh = () => {
    profileQuery.refetch();
    repQuery.refetch();
    questionsQuery.refetch();
    articlesQuery.refetch();
    workflowsQuery.refetch();
    bookmarksQuery.refetch();
  };

  const quickModules = [
    {
      label: 'Môn học',
      icon: 'book-open' as const,
      color: colors.moduleCourses,
      bg: colors.moduleCoursesBg,
      onPress: () => navigation.navigate('Main', { screen: 'CoursesTab' }),
    },
    {
      label: 'Hỏi đáp',
      icon: 'help-circle' as const,
      color: colors.moduleDiscussions,
      bg: colors.moduleDiscussionsBg,
      onPress: () =>
        navigation.navigate('Main', { screen: 'ResourcesTab', params: { initialTab: 'questions' } }),
    },
    {
      label: 'Bài viết',
      icon: 'file-text' as const,
      color: colors.moduleArticles,
      bg: colors.moduleArticlesBg,
      onPress: () =>
        navigation.navigate('Main', { screen: 'ResourcesTab', params: { initialTab: 'articles' } }),
    },
    {
      label: 'Workflows',
      icon: 'git-branch' as const,
      color: colors.moduleWorkflows,
      bg: colors.moduleWorkflowsBg,
      onPress: () =>
        navigation.navigate('Main', { screen: 'ResourcesTab', params: { initialTab: 'workflows' } }),
    },
    {
      label: 'Tài liệu',
      icon: 'download' as const,
      color: colors.moduleMaterials,
      bg: colors.moduleMaterialsBg,
      onPress: () =>
        navigation.navigate('Main', { screen: 'ResourcesTab', params: { initialTab: 'materials' } }),
    },
    {
      label: 'Đánh giá',
      icon: 'star' as const,
      color: colors.moduleRatings,
      bg: colors.moduleRatingsBg,
      onPress: () =>
        navigation.navigate('Main', { screen: 'ResourcesTab', params: { initialTab: 'reviews' } }),
    },
    {
      label: 'Tin nhắn',
      icon: 'message-circle' as const,
      color: colors.primary,
      bg: colors.primaryLight,
      onPress: () => navigation.navigate('Main', { screen: 'MessagesTab' }),
    },
    {
      label: 'Hỗ trợ',
      icon: 'life-buoy' as const,
      color: colors.moduleHelpdesk,
      bg: colors.moduleHelpdeskBg,
      onPress: () => navigation.navigate('SupportTickets'),
    },
  ];

  const openItem = (item: UnifiedFeedItem) => {
    if (item.type === 'QUESTION') {
      navigation.navigate('QuestionDetail', { questionId: item.id });
    } else if (item.type === 'ARTICLE') {
      navigation.navigate('ArticleDetail', { articleId: item.id });
    } else {
      navigation.navigate('WorkflowDetail', { workflowId: item.id });
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Clean uncluttered top bar (Messages is now on the center Bottom Tab) */}
      <HeaderBar
        showLogo
        showCampusSelector
        showSearch
        showQuickCreate
        showMessages={false}
        showNotifications
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Real Profile Summary Card -> Tap opens UserWall */}
        <Card
          style={styles.welcomeCard}
          onPress={() => navigation.navigate('UserWall', { userId: currentUser?.userId })}
        >
          <View style={styles.welcomeRow}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.welcomeName, { color: colors.text }]} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={[styles.welcomeMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                {[studentCode, campus, major].filter(Boolean).join(' • ') || currentUser?.email}
              </Text>
              <View style={styles.karmaRow}>
                <Badge label={`${karma} Karma`} variant="primary" />
              </View>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('AskQuestion')}
              style={[styles.askMiniBtn, { backgroundColor: colors.primary }]}
            >
              <Feather name="edit-3" size={14} color="#FFFFFF" />
              <Text style={styles.askMiniText}>Hỏi nhanh</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* 8 Academic Modules Quick Access Grid */}
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>KHÁM PHÁ NHANH</Text>
        <View style={styles.moduleGrid}>
          {quickModules.map((mod) => (
            <TouchableOpacity
              key={mod.label}
              onPress={mod.onPress}
              activeOpacity={0.8}
              style={[
                styles.moduleItem,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.moduleIconWrap, { backgroundColor: mod.bg }]}>
                <Feather name={mod.icon} size={18} color={mod.color} />
              </View>
              <Text style={[styles.moduleLabel, { color: colors.text }]} numberOfLines={1}>
                {mod.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Source Filter Tabs */}
        <View style={styles.filterHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Bảng tin cộng đồng</Text>
          <View style={styles.sortRow}>
            {(
              [
                { id: 'newest', label: 'Mới nhất' },
                { id: 'popular', label: 'Nổi bật' },
                { id: 'unanswered', label: 'Chưa giải đáp' },
              ] as const
            ).map((s) => {
              const active = sortMode === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => setSortMode(s.id)}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: active ? colors.primaryLight : 'transparent',
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sortText,
                      { color: active ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'QUESTION', label: 'Câu hỏi Q&A' },
              { id: 'ARTICLE', label: 'Bài viết' },
              { id: 'WORKFLOW', label: 'Workflows' },
            ] as const
          ).map((t) => {
            const active = sourceTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setSourceTab(t.id)}
                style={[
                  styles.sourcePill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sourcePillText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Feed Content */}
        {isLoading ? (
          <CardSkeletonList count={4} />
        ) : isError ? (
          <ErrorState
            message={extractApiError(
              questionsQuery.error || articlesQuery.error || workflowsQuery.error
            )}
            onRetry={onRefresh}
          />
        ) : unifiedItems.length === 0 ? (
          <EmptyState
            icon="compass"
            title="Chưa có nội dung phù hợp"
            description="Thử chuyển bộ lọc khác hoặc trở thành người đầu tiên đặt câu hỏi."
            actionLabel="Đặt câu hỏi mới"
            onAction={() => navigation.navigate('AskQuestion')}
          />
        ) : (
          <View style={styles.feedList}>
            {unifiedItems.map((item) => {
              const isBookmarked = bookmarkedLookup.has(`${item.type}_${item.id}`);
              const myVote = votedMap[item.key] ?? null;

              return (
                <Card key={item.key} onPress={() => openItem(item)} style={styles.feedCard}>
                  <View style={styles.cardMetaRow}>
                    <Badge
                      label={
                        item.type === 'QUESTION'
                          ? 'Hỏi đáp'
                          : item.type === 'ARTICLE'
                          ? 'Bài viết'
                          : 'Workflow'
                      }
                      variant={
                        item.type === 'QUESTION'
                          ? 'purple'
                          : item.type === 'ARTICLE'
                          ? 'success'
                          : 'info'
                      }
                    />
                    {item.hasBestAnswer && <Badge label="Đã giải đáp" variant="success" />}
                    {item.stepCount ? (
                      <Badge label={`${item.stepCount} bước`} variant="neutral" />
                    ) : null}
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {formatRelativeTime(item.createdAt)}
                    </Text>
                  </View>

                  {item.coverImageUrl ? (
                    <Image
                      source={{ uri: item.coverImageUrl }}
                      style={styles.coverImage}
                      resizeMode="cover"
                    />
                  ) : null}

                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                    {item.title}
                  </Text>

                  {item.excerpt ? (
                    <Text
                      style={[styles.cardExcerpt, { color: colors.textSecondary }]}
                      numberOfLines={3}
                    >
                      {item.excerpt}
                    </Text>
                  ) : null}

                  <View style={[styles.cardFooter, { borderTopColor: colors.borderLight }]}>
                    <Text style={[styles.authorText, { color: colors.textMuted }]} numberOfLines={1}>
                      {item.authorName}
                    </Text>

                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        style={styles.actionChip}
                        onPress={() =>
                          voteMutation.mutate({ type: item.type, id: item.id, value: 1 })
                        }
                      >
                        <Ionicons
                          name={myVote === 1 ? 'arrow-up-circle' : 'arrow-up-circle-outline'}
                          size={17}
                          color={myVote === 1 ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.actionCount,
                            { color: myVote === 1 ? colors.primary : colors.textSecondary },
                          ]}
                        >
                          {item.upvotes + (myVote === 1 ? 1 : 0)}
                        </Text>
                      </TouchableOpacity>

                      {item.type === 'QUESTION' && (
                        <View style={styles.actionChip}>
                          <Feather name="message-square" size={14} color={colors.textSecondary} />
                          <Text style={[styles.actionCount, { color: colors.textSecondary }]}>
                            {item.commentsCount}
                          </Text>
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.actionChip}
                        onPress={() =>
                          bookmarkMutation.mutate({ type: item.type, id: item.id })
                        }
                      >
                        <Ionicons
                          name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                          size={16}
                          color={isBookmarked ? colors.primary : colors.textSecondary}
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionChip}
                        onPress={() =>
                          Share.share({
                            message: `${item.title} — FHub Community`,
                          })
                        }
                      >
                        <Feather name="share-2" size={14} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: Spacing.lg, paddingBottom: 32 },
  welcomeCard: { marginBottom: Spacing.lg },
  welcomeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarImg: { width: 46, height: 46, borderRadius: 23 },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: FontSize.body },
  welcomeName: { fontSize: FontSize.bodyLg, fontWeight: '800' },
  welcomeMeta: { fontSize: FontSize.caption, marginTop: 2 },
  karmaRow: { marginTop: 5 },
  askMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.pill,
  },
  askMiniText: { color: '#FFFFFF', fontSize: FontSize.caption, fontWeight: '700' },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.xl,
  },
  moduleItem: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  moduleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  moduleLabel: { fontSize: 11, fontWeight: '600' },
  filterHeader: { marginBottom: 10 },
  sectionTitle: { fontSize: FontSize.title, fontWeight: '800', marginBottom: 8 },
  sortRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  sortText: { fontSize: FontSize.caption, fontWeight: '600' },
  tabRow: { gap: 8, paddingBottom: 12 },
  sourcePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  sourcePillText: { fontSize: FontSize.bodySm, fontWeight: '700' },
  feedList: { gap: Spacing.md },
  feedCard: { padding: Spacing.lg },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  dateText: { marginLeft: 'auto', fontSize: FontSize.caption },
  coverImage: {
    width: '100%',
    height: 165,
    borderRadius: 10,
    marginBottom: 10,
  },
  cardTitle: { fontSize: FontSize.titleSm, fontWeight: '700', lineHeight: 22 },
  cardExcerpt: { fontSize: FontSize.bodySm, lineHeight: 19, marginTop: 6 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  authorText: { fontSize: FontSize.caption, fontWeight: '600', flex: 1, marginRight: 8 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionCount: { fontSize: FontSize.caption, fontWeight: '700' },
});
