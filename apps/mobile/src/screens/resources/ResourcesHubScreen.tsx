import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import {
  articleApi,
  courseReviewApi,
  questionApi,
  seriesApi,
  studyMaterialApi,
  workflowApi,
} from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import {
  extractApiError,
  extractImagesFromContent,
  formatFileSize,
  formatRelativeTime,
  stripHtmlAndMarkdown,
} from '../../utils/formatters';

// Kiểu Navigation, Route và định danh các tab tài nguyên
type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RouteP = RouteProp<MainTabParamList, 'ResourcesTab'>;
type ResourceTab = 'questions' | 'articles' | 'workflows' | 'materials' | 'reviews';

// Màn hình trung tâm Tài nguyên tổng hợp Q&A, Bài viết/Series, Workflows, Tài liệu và Đánh giá
export const ResourcesHubScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const { colors } = useTheme();

  // State quản lý tab đang chọn, chế độ phụ của bài viết và từ khóa tìm kiếm
  const [activeTab, setActiveTab] = useState<ResourceTab>(
    route.params?.initialTab || 'questions'
  );
  const [articleSubMode, setArticleSubMode] = useState<'articles' | 'series'>('articles');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Đồng bộ tab đang chọn khi điều hướng kèm tham số initialTab
  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  // Các truy vấn dữ liệu cho từng mục, chỉ kích hoạt khi tab tương ứng đang được mở
  const questionsQuery = useQuery({
    queryKey: ['resources-questions', appliedSearch],
    queryFn: () =>
      questionApi.getQuestions({ search: appliedSearch || undefined, pageSize: 20 }),
    enabled: activeTab === 'questions',
  });

  const articlesQuery = useQuery({
    queryKey: ['resources-articles', appliedSearch],
    queryFn: () =>
      articleApi.getArticles({ search: appliedSearch || undefined, status: 'PUBLISHED', pageSize: 20 }),
    enabled: activeTab === 'articles' && articleSubMode === 'articles',
  });

  const seriesQuery = useQuery({
    queryKey: ['resources-series', appliedSearch],
    queryFn: () => seriesApi.getSeriesList({ search: appliedSearch || undefined, pageSize: 20 }),
    enabled: activeTab === 'articles' && articleSubMode === 'series',
  });

  const workflowsQuery = useQuery({
    queryKey: ['resources-workflows', appliedSearch],
    queryFn: () => workflowApi.getWorkflows({ search: appliedSearch || undefined, pageSize: 20 }),
    enabled: activeTab === 'workflows',
  });

  const materialsQuery = useQuery({
    queryKey: ['resources-materials', appliedSearch],
    queryFn: () =>
      studyMaterialApi.getMaterials({ search: appliedSearch || undefined, pageSize: 20 }),
    enabled: activeTab === 'materials',
  });

  const reviewsQuery = useQuery({
    queryKey: ['resources-reviews', appliedSearch],
    queryFn: () =>
      courseReviewApi.getReviews({ search: appliedSearch || undefined, pageSize: 20 }),
    enabled: activeTab === 'reviews',
  });

  // Chọn query đang hoạt động để dùng chung cho trạng thái tải, lỗi và kéo làm mới
  const activeQuery =
    activeTab === 'questions'
      ? questionsQuery
      : activeTab === 'articles'
      ? articleSubMode === 'articles'
        ? articlesQuery
        : seriesQuery
      : activeTab === 'workflows'
      ? workflowsQuery
      : activeTab === 'materials'
      ? materialsQuery
      : reviewsQuery;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Tài nguyên"
        showSearch
        showNotifications
        rightAction={
          <TouchableOpacity
            onPress={() => {
              if (activeTab === 'questions') navigation.navigate('AskQuestion');
              else if (activeTab === 'articles') navigation.navigate('CreateArticle');
              else if (activeTab === 'workflows') navigation.navigate('CreateWorkflow');
              else if (activeTab === 'materials') navigation.navigate('AddMaterial');
              else navigation.navigate('CreateReview');
            }}
            style={[styles.reviewBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="plus" size={15} color="#FFFFFF" />
            <Text style={styles.reviewBtnText}>
              {activeTab === 'questions'
                ? 'Đặt câu hỏi'
                : activeTab === 'articles'
                ? 'Viết bài'
                : activeTab === 'workflows'
                ? 'Workflow'
                : activeTab === 'materials'
                ? 'Đăng tệp'
                : 'Đánh giá'}
            </Text>
          </TouchableOpacity>
        }
      />

      {/* Thanh 5 tab tài nguyên (tích hợp Hỏi đáp Q&A) và ô tìm kiếm */}
      <View
        style={[
          styles.segmentWrap,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentRow}>
          {(
            [
              { id: 'questions', label: 'Hỏi đáp Q&A' },
              { id: 'articles', label: 'Bài viết' },
              { id: 'workflows', label: 'Workflows' },
              { id: 'materials', label: 'Tài liệu' },
              { id: 'reviews', label: 'Đánh giá' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <Feather name="search" size={15} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Tìm kiếm trong mục này..."
            placeholderTextColor={colors.textMuted}
            value={searchInput}
            onChangeText={(txt) => {
              setSearchInput(txt);
              if (!txt.trim()) setAppliedSearch('');
            }}
            onSubmitEditing={() => setAppliedSearch(searchInput.trim())}
            returnKeyType="search"
          />
          {searchInput.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchInput('');
                setAppliedSearch('');
              }}
            >
              <Feather name="x" size={15} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {activeTab === 'articles' && (
          <View style={styles.subToggleRow}>
            <TouchableOpacity
              onPress={() => setArticleSubMode('articles')}
              style={[
                styles.subPill,
                {
                  backgroundColor:
                    articleSubMode === 'articles' ? colors.primaryLight : 'transparent',
                  borderColor:
                    articleSubMode === 'articles' ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.subPillText,
                  {
                    color:
                      articleSubMode === 'articles' ? colors.primary : colors.textSecondary,
                  },
                ]}
              >
                Tất cả bài viết
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setArticleSubMode('series')}
              style={[
                styles.subPill,
                {
                  backgroundColor:
                    articleSubMode === 'series' ? colors.primaryLight : 'transparent',
                  borderColor: articleSubMode === 'series' ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.subPillText,
                  {
                    color: articleSubMode === 'series' ? colors.primary : colors.textSecondary,
                  },
                ]}
              >
                Series Collections
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={activeQuery.isRefetching}
            onRefresh={() => {
              activeQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {activeQuery.isLoading ? (
          <CardSkeletonList count={4} />
        ) : activeQuery.isError ? (
          <ErrorState
            message={extractApiError(activeQuery.error)}
            onRetry={() => activeQuery.refetch()}
          />
        ) : (
          <>
            {/* Danh sách câu hỏi Q&A */}
            {activeTab === 'questions' && (
              (questionsQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="help-circle"
                  title="Chưa có câu hỏi nào"
                  description="Hãy đặt câu hỏi đầu tiên để nhận sự hỗ trợ từ cộng đồng FHub."
                  actionLabel="Đặt câu hỏi"
                  onAction={() => navigation.navigate('AskQuestion')}
                />
              ) : (
                (questionsQuery.data?.items || []).map((q) => {
                  const thumb = extractImagesFromContent(q.body)[0];
                  return (
                    <Card
                      key={q.questionId}
                      style={styles.itemCard}
                      onPress={() =>
                        navigation.navigate('QuestionDetail', { questionId: q.questionId })
                      }
                    >
                      <View style={styles.metaRow}>
                        {q.hasBestAnswer ? (
                          <Badge label="Đã có đáp án" variant="success" />
                        ) : (
                          <Badge label="Hỏi đáp Q&A" variant="purple" />
                        )}
                        <Text style={[styles.dateText, { color: colors.textMuted }]}>
                          {formatRelativeTime(q.createdAt)}
                        </Text>
                      </View>
                      {thumb ? (
                        <Image source={{ uri: thumb }} style={styles.cover} resizeMode="cover" />
                      ) : null}
                      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                        {q.title}
                      </Text>
                      <Text
                        style={[styles.cardDesc, { color: colors.textSecondary }]}
                        numberOfLines={3}
                      >
                        {stripHtmlAndMarkdown(q.body)}
                      </Text>
                      <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                        {q.upvoteCount - q.downvoteCount} bình chọn • {q.answerCount} câu trả lời • {q.viewCount} lượt xem
                      </Text>
                    </Card>
                  );
                })
              )
            )}

            {/* Danh sách bài viết */}
            {activeTab === 'articles' && articleSubMode === 'articles' && (
              (articlesQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="file-text"
                  title="Chưa có bài viết nào"
                  description="Chưa có bài viết học thuật phù hợp với bộ lọc."
                />
              ) : (
                (articlesQuery.data?.items || []).map((a) => (
                  <Card
                    key={a.articleId}
                    style={styles.itemCard}
                    onPress={() =>
                      navigation.navigate('ArticleDetail', { articleId: a.articleId })
                    }
                  >
                    {a.coverImageUrl ? (
                      <Image
                        source={{ uri: a.coverImageUrl }}
                        style={styles.cover}
                        resizeMode="cover"
                      />
                    ) : null}
                    <View style={styles.metaRow}>
                      <Badge label={a.articleType || 'Bài viết'} variant="success" />
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatRelativeTime(a.publishedAt || a.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                      {a.title}
                    </Text>
                    {a.summary ? (
                      <Text
                        style={[styles.cardDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {stripHtmlAndMarkdown(a.summary)}
                      </Text>
                    ) : null}
                    <View style={styles.readMoreRow}>
                      <Text style={[styles.readMore, { color: colors.primary }]}>
                        Đọc bài viết
                      </Text>
                      <Feather name="arrow-right" size={13} color={colors.primary} />
                    </View>
                  </Card>
                ))
              )
            )}

            {/* Danh sách chuỗi bài viết (Series) */}
            {activeTab === 'articles' && articleSubMode === 'series' && (
              (seriesQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="layers"
                  title="Chưa có Series nào"
                  description="Các chuỗi bài viết học thuật sẽ hiển thị tại đây."
                />
              ) : (
                (seriesQuery.data?.items || []).map((s) => (
                  <Card
                    key={s.seriesId}
                    style={styles.itemCard}
                    onPress={() =>
                      navigation.navigate('SeriesDetail', { seriesId: s.seriesId })
                    }
                  >
                    <View style={styles.metaRow}>
                      <Badge label={`Series • ${s.itemCount ?? 0} mục`} variant="purple" />
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatRelativeTime(s.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>{s.title}</Text>
                    {s.description ? (
                      <Text
                        style={[styles.cardDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {s.description}
                      </Text>
                    ) : null}
                  </Card>
                ))
              )
            )}

            {/* Danh sách quy trình Workflows */}
            {activeTab === 'workflows' && (
              (workflowsQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="git-branch"
                  title="Chưa có Shared Workflow"
                  description="Các quy trình học tập / làm đồ án sẽ xuất hiện tại đây."
                />
              ) : (
                (workflowsQuery.data?.items || []).map((w) => (
                  <Card
                    key={w.workflowId}
                    style={styles.itemCard}
                    onPress={() =>
                      navigation.navigate('WorkflowDetail', { workflowId: w.workflowId })
                    }
                  >
                    <View style={styles.metaRow}>
                      <Badge label={`${w.stepCount ?? 0} bước`} variant="info" />
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatRelativeTime(w.publishedAt || w.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>{w.title}</Text>
                    {w.summary ? (
                      <Text
                        style={[styles.cardDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {stripHtmlAndMarkdown(w.summary)}
                      </Text>
                    ) : null}
                  </Card>
                ))
              )
            )}

            {/* Danh sách tài liệu học tập */}
            {activeTab === 'materials' && (
              (materialsQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="download"
                  title="Chưa có tài liệu học tập"
                  description="Tài liệu chia sẻ theo môn học sẽ hiển thị tại đây."
                />
              ) : (
                (materialsQuery.data?.items || []).map((m) => (
                  <Card
                    key={m.studyMaterialId}
                    style={styles.itemCard}
                    onPress={() =>
                      navigation.navigate('StudyMaterialDetail', {
                        materialId: m.studyMaterialId,
                      })
                    }
                  >
                    <View style={styles.metaRow}>
                      <Badge
                        label={m.materialType === 'LINK' ? 'Liên kết ngoài' : 'Tài liệu tệp'}
                        variant="warning"
                      />
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {m.downloadCount} lượt tải
                      </Text>
                    </View>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>{m.title}</Text>
                    {m.description ? (
                      <Text
                        style={[styles.cardDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {m.description}
                      </Text>
                    ) : null}
                    {m.fileName ? (
                      <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                        {m.fileName} • {formatFileSize(m.fileSizeBytes)}
                      </Text>
                    ) : null}
                  </Card>
                ))
              )
            )}

            {/* Danh sách đánh giá môn học */}
            {activeTab === 'reviews' && (
              (reviewsQuery.data?.items || []).length === 0 ? (
                <EmptyState
                  icon="star"
                  title="Chưa có đánh giá môn học"
                  description="Chia sẻ trải nghiệm học tập của bạn ngay hôm nay."
                  actionLabel="Viết đánh giá"
                  onAction={() => navigation.navigate('CreateReview')}
                />
              ) : (
                (reviewsQuery.data?.items || []).map((r) => (
                  <Card key={r.courseReviewId} style={styles.itemCard}>
                    <View style={styles.metaRow}>
                      <Badge
                        label={`${r.semesterCode} ${r.academicYear}`}
                        variant="primary"
                      />
                      <View style={styles.ratingRow}>
                        <Ionicons name="star" size={14} color={colors.warning} />
                        <Text style={[styles.ratingNum, { color: colors.text }]}>
                          {r.overallRating}/5
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.fileMeta, { color: colors.textSecondary, marginTop: 8 }]}>
                      Độ khó: {r.difficultyRating}/5 • Khối lượng: {r.workloadRating}/5
                      {r.workloadHoursPerWeek ? ` • ${r.workloadHoursPerWeek}h/tuần` : ''}
                    </Text>
                    {r.reviewContent ? (
                      <Text style={[styles.cardDesc, { color: colors.text, marginTop: 8 }]}>
                        {r.reviewContent}
                      </Text>
                    ) : null}
                    {r.survivalTips ? (
                      <View
                        style={[
                          styles.tipBox,
                          { backgroundColor: colors.successLight, borderColor: colors.success },
                        ]}
                      >
                        <Text style={[styles.tipLabel, { color: colors.success }]}>
                          Mẹo qua môn:
                        </Text>
                        <Text style={[styles.tipText, { color: colors.text }]}>
                          {r.survivalTips}
                        </Text>
                      </View>
                    ) : null}
                  </Card>
                ))
              )
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
  },
  reviewBtnText: { color: '#FFFFFF', fontSize: FontSize.caption, fontWeight: '700' },
  segmentWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    gap: 10,
  },
  segmentRow: { gap: 8 },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  segmentText: { fontSize: FontSize.caption, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: FontSize.bodySm },
  subToggleRow: { flexDirection: 'row', gap: 8 },
  subPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  subPillText: { fontSize: FontSize.caption, fontWeight: '700' },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  itemCard: { marginBottom: 12 },
  cover: { width: '100%', height: 155, borderRadius: 10, marginVertical: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateText: { fontSize: FontSize.caption },
  cardTitle: { fontSize: FontSize.titleSm, fontWeight: '700', marginTop: 6, lineHeight: 22 },
  cardDesc: { fontSize: FontSize.bodySm, marginTop: 5, lineHeight: 19 },
  fileMeta: { fontSize: FontSize.caption, marginTop: 6, fontWeight: '600' },
  readMoreRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  readMore: { fontSize: FontSize.bodySm, fontWeight: '700' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingNum: { fontSize: FontSize.bodySm, fontWeight: '700' },
  tipBox: { marginTop: 10, padding: 10, borderRadius: 8, borderLeftWidth: 3 },
  tipLabel: { fontSize: FontSize.caption, fontWeight: '700', marginBottom: 2 },
  tipText: { fontSize: FontSize.bodySm, lineHeight: 18 },
});
