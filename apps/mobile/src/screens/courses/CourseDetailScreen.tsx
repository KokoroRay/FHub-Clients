import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import {
  courseReviewApi,
  questionApi,
  studyMaterialApi,
  workflowApi,
} from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import {
  extractApiError,
  formatFileSize,
  formatRelativeTime,
  stripHtmlAndMarkdown,
} from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RouteP = RouteProp<RootStackParamList, 'CourseDetail'>;
type CourseSubTab = 'overview' | 'discussions' | 'materials' | 'workflows' | 'reviews';

// Màn hình chi tiết môn học với 5 tab con (Tổng quan, Hỏi đáp, Tài liệu, Workflows, Đánh giá)
export const CourseDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  const { courseId: paramId, courseCode } = route.params;
  const [activeTab, setActiveTab] = useState<CourseSubTab>('overview');

  // Tải thông tin chi tiết môn học theo ID hoặc mã môn
  const courseQuery = useQuery({
    queryKey: ['course-detail', paramId || courseCode],
    queryFn: () => taxonomyApi.getCourseByIdOrCode(paramId || courseCode),
  });

  const resolvedCourseId = courseQuery.data?.courseId ?? paramId;

  // Tải danh sách hỏi đáp, tài liệu, workflow và đánh giá thuộc môn học
  const questionsQuery = useQuery({
    queryKey: ['course-questions', resolvedCourseId],
    queryFn: () => questionApi.getQuestions({ courseId: resolvedCourseId, pageSize: 20 }),
    enabled: Boolean(resolvedCourseId),
  });

  const materialsQuery = useQuery({
    queryKey: ['course-materials', resolvedCourseId],
    queryFn: () => studyMaterialApi.getMaterials({ courseId: resolvedCourseId, pageSize: 20 }),
    enabled: Boolean(resolvedCourseId),
  });

  const workflowsQuery = useQuery({
    queryKey: ['course-workflows', resolvedCourseId],
    queryFn: () => workflowApi.getWorkflows({ courseId: resolvedCourseId, pageSize: 20 }),
    enabled: Boolean(resolvedCourseId),
  });

  const reviewsQuery = useQuery({
    queryKey: ['course-reviews', resolvedCourseId],
    queryFn: () => courseReviewApi.getReviews({ courseId: resolvedCourseId, pageSize: 20 }),
    enabled: Boolean(resolvedCourseId),
  });

  // Bật/tắt trạng thái theo dõi môn học và làm mới cache liên quan
  const followMutation = useMutation({
    mutationFn: async () => {
      if (!courseQuery.data) return;
      if (courseQuery.data.isFollowing) {
        await taxonomyApi.unfollowCourse(courseQuery.data.courseId);
      } else {
        await taxonomyApi.followCourse(courseQuery.data.courseId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-detail', paramId || courseCode] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (err) => Alert.alert('Lỗi', extractApiError(err)),
  });

  const course = courseQuery.data;
  const questions = questionsQuery.data?.items || [];
  const materials = materialsQuery.data?.items || [];
  const workflows = workflowsQuery.data?.items || [];
  const reviews = reviewsQuery.data?.items || [];

  // Tính điểm đánh giá trung bình từ danh sách review hoặc dùng giá trị từ API môn học
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.overallRating, 0) / reviews.length).toFixed(1)
      : course?.averageRating
      ? course.averageRating.toFixed(1)
      : null;

  // Làm mới toàn bộ dữ liệu môn học và các tab con khi kéo xuống
  const onRefresh = () => {
    courseQuery.refetch();
    questionsQuery.refetch();
    materialsQuery.refetch();
    workflowsQuery.refetch();
    reviewsQuery.refetch();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title={course?.code || courseCode} showBack showSearch={false} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={courseQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {courseQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : courseQuery.isError || !course ? (
          <ErrorState
            message={extractApiError(courseQuery.error)}
            onRetry={() => courseQuery.refetch()}
          />
        ) : (
          <>
            {/* Thẻ giới thiệu môn học (Hero Card) */}
            <Card style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <Text style={[styles.codeBig, { color: colors.primary }]}>{course.code}</Text>
                <Badge label={`${course.credits} Tín chỉ`} variant="neutral" />
              </View>

              <Text style={[styles.courseTitle, { color: colors.text }]}>{course.name}</Text>

              {course.description ? (
                <Text style={[styles.courseDesc, { color: colors.textSecondary }]}>
                  {course.description}
                </Text>
              ) : null}

              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <Ionicons name="star" size={14} color={colors.warning} />
                  <Text style={[styles.statText, { color: colors.text }]}>
                    {avgRating ? `${avgRating}/5.0 (${reviews.length})` : 'Chưa có đánh giá'}
                  </Text>
                </View>
                <View style={styles.statChip}>
                  <Feather name="users" size={14} color={colors.textMuted} />
                  <Text style={[styles.statText, { color: colors.textSecondary }]}>
                    {course.followersCount} người theo dõi
                  </Text>
                </View>
              </View>

              <View style={styles.heroActions}>
                <Button
                  title={course.isFollowing ? 'Đang theo dõi' : 'Theo dõi môn'}
                  variant={course.isFollowing ? 'secondary' : 'primary'}
                  size="sm"
                  loading={followMutation.isPending}
                  icon={
                    <Feather
                      name={course.isFollowing ? 'check' : 'plus'}
                      size={14}
                      color={course.isFollowing ? colors.primary : '#FFFFFF'}
                    />
                  }
                  onPress={() => followMutation.mutate()}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Đánh giá môn"
                  variant="outline"
                  size="sm"
                  icon={<Feather name="star" size={14} color={colors.text} />}
                  onPress={() =>
                    navigation.navigate('CreateReview', {
                      courseId: course.courseId,
                      courseCode: course.code,
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </Card>

            {/* Thanh chuyển đổi 5 tab nội dung của môn học */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabRow}
            >
              {(
                [
                  { id: 'overview', label: 'Tổng quan' },
                  { id: 'discussions', label: `Hỏi đáp (${questions.length})` },
                  { id: 'materials', label: `Tài liệu (${materials.length})` },
                  { id: 'workflows', label: `Workflows (${workflows.length})` },
                  { id: 'reviews', label: `Đánh giá (${reviews.length})` },
                ] as const
              ).map((t) => {
                const active = activeTab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setActiveTab(t.id)}
                    style={[
                      styles.tabPill,
                      {
                        borderBottomColor: active ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Nội dung tương ứng với tab đang chọn */}
            {activeTab === 'overview' && (
              <View style={styles.tabBody}>
                <Card>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    Thông tin & Đề cương môn học
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                    {course.description || 'Chưa có mô tả chi tiết cho môn học này.'}
                  </Text>

                  <View style={styles.infoGrid}>
                    <View
                      style={[
                        styles.infoTile,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.infoTileLabel, { color: colors.textMuted }]}>
                        Số tín chỉ
                      </Text>
                      <Text style={[styles.infoTileVal, { color: colors.text }]}>
                        {course.credits} Tín chỉ
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.infoTile,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.infoTileLabel, { color: colors.textMuted }]}>
                        Học kỳ gợi ý
                      </Text>
                      <Text style={[styles.infoTileVal, { color: colors.text }]}>
                        {course.semester ? `Kỳ ${course.semester}` : 'Theo khung CT'}
                      </Text>
                    </View>
                  </View>
                </Card>

                <Card>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    Đóng góp cho môn {course.code}
                  </Text>
                  <View style={styles.heroActions}>
                    <Button
                      title="Đặt câu hỏi"
                      size="sm"
                      onPress={() =>
                        navigation.navigate('AskQuestion', {
                          courseId: course.courseId,
                          courseCode: course.code,
                        })
                      }
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Viết đánh giá"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        navigation.navigate('CreateReview', {
                          courseId: course.courseId,
                          courseCode: course.code,
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </Card>
              </View>
            )}

            {activeTab === 'discussions' && (
              <View style={styles.tabBody}>
                {questions.length === 0 ? (
                  <EmptyState
                    icon="help-circle"
                    title="Chưa có câu hỏi nào"
                    description={`Hãy là người đầu tiên đặt câu hỏi cho môn ${course.code}.`}
                    actionLabel="Đặt câu hỏi"
                    onAction={() =>
                      navigation.navigate('AskQuestion', {
                        courseId: course.courseId,
                        courseCode: course.code,
                      })
                    }
                  />
                ) : (
                  questions.map((q) => (
                    <Card
                      key={q.questionId}
                      onPress={() =>
                        navigation.navigate('QuestionDetail', { questionId: q.questionId })
                      }
                    >
                      <View style={styles.itemMetaRow}>
                        {q.hasBestAnswer && <Badge label="Đã giải đáp" variant="success" />}
                        <Text style={[styles.dateSm, { color: colors.textMuted }]}>
                          {formatRelativeTime(q.createdAt)}
                        </Text>
                      </View>
                      <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>
                        {q.title}
                      </Text>
                      <Text
                        style={[styles.itemExcerpt, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {stripHtmlAndMarkdown(q.body)}
                      </Text>
                      <Text style={[styles.itemStats, { color: colors.textMuted }]}>
                        {q.upvoteCount} bình chọn • {q.answerCount} câu trả lời
                      </Text>
                    </Card>
                  ))
                )}
              </View>
            )}

            {activeTab === 'materials' && (
              <View style={styles.tabBody}>
                {materials.length === 0 ? (
                  <EmptyState
                    icon="file-text"
                    title="Chưa có tài liệu học tập"
                    description="Chưa có tài liệu nào được chia sẻ cho môn học này."
                  />
                ) : (
                  materials.map((m) => (
                    <Card
                      key={m.studyMaterialId}
                      onPress={() =>
                        navigation.navigate('StudyMaterialDetail', {
                          materialId: m.studyMaterialId,
                        })
                      }
                    >
                      <View style={styles.itemMetaRow}>
                        <Badge
                          label={m.materialType === 'LINK' ? 'Liên kết' : 'Tệp tin'}
                          variant="warning"
                        />
                        <Text style={[styles.dateSm, { color: colors.textMuted }]}>
                          {m.downloadCount} lượt tải
                        </Text>
                      </View>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{m.title}</Text>
                      {m.fileName ? (
                        <Text style={[styles.itemStats, { color: colors.textMuted }]}>
                          {m.fileName} • {formatFileSize(m.fileSizeBytes)}
                        </Text>
                      ) : null}
                    </Card>
                  ))
                )}
              </View>
            )}

            {activeTab === 'workflows' && (
              <View style={styles.tabBody}>
                {workflows.length === 0 ? (
                  <EmptyState
                    icon="git-branch"
                    title="Chưa có Workflow"
                    description="Chưa có quy trình học tập / đồ án nào cho môn này."
                  />
                ) : (
                  workflows.map((w) => (
                    <Card
                      key={w.workflowId}
                      onPress={() =>
                        navigation.navigate('WorkflowDetail', { workflowId: w.workflowId })
                      }
                    >
                      <View style={styles.itemMetaRow}>
                        <Badge label={`${w.stepCount || 0} bước`} variant="info" />
                        <Text style={[styles.dateSm, { color: colors.textMuted }]}>
                          {formatRelativeTime(w.createdAt)}
                        </Text>
                      </View>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{w.title}</Text>
                      {w.summary ? (
                        <Text
                          style={[styles.itemExcerpt, { color: colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {stripHtmlAndMarkdown(w.summary)}
                        </Text>
                      ) : null}
                    </Card>
                  ))
                )}
              </View>
            )}

            {activeTab === 'reviews' && (
              <View style={styles.tabBody}>
                {reviews.length === 0 ? (
                  <EmptyState
                    icon="star"
                    title="Chưa có đánh giá nào"
                    description={`Chia sẻ trải nghiệm học môn ${course.code} để giúp các bạn khóa sau!`}
                    actionLabel="Viết đánh giá"
                    onAction={() =>
                      navigation.navigate('CreateReview', {
                        courseId: course.courseId,
                        courseCode: course.code,
                      })
                    }
                  />
                ) : (
                  reviews.map((r) => (
                    <Card key={r.courseReviewId}>
                      <View style={styles.itemMetaRow}>
                        <Badge label={`${r.semesterCode} ${r.academicYear}`} variant="primary" />
                        <View style={styles.ratingBadge}>
                          <Ionicons name="star" size={13} color={colors.warning} />
                          <Text style={[styles.ratingVal, { color: colors.text }]}>
                            {r.overallRating}/5
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.itemStats, { color: colors.textSecondary, marginTop: 6 }]}>
                        Độ khó: {r.difficultyRating}/5 • Khối lượng: {r.workloadRating}/5
                        {r.workloadHoursPerWeek ? ` (${r.workloadHoursPerWeek}h/tuần)` : ''}
                      </Text>
                      {r.reviewContent ? (
                        <Text style={[styles.bodyText, { color: colors.text, marginTop: 8 }]}>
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
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  heroCard: { marginBottom: Spacing.md },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  codeBig: { fontSize: FontSize.titleLg, fontWeight: '800' },
  courseTitle: { fontSize: FontSize.titleLg, fontWeight: '800', lineHeight: 26 },
  courseDesc: { fontSize: FontSize.bodySm, lineHeight: 20, marginTop: 6 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: FontSize.bodySm, fontWeight: '600' },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  tabRow: { gap: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(148,163,184,0.2)', marginBottom: 14 },
  tabPill: { paddingVertical: 10, borderBottomWidth: 2 },
  tabText: { fontSize: FontSize.bodySm, fontWeight: '700' },
  tabBody: { gap: 12 },
  sectionHeading: { fontSize: FontSize.titleSm, fontWeight: '700', marginBottom: 8 },
  bodyText: { fontSize: FontSize.body, lineHeight: 21 },
  infoGrid: { flexDirection: 'row', gap: 10, marginTop: 14 },
  infoTile: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1 },
  infoTileLabel: { fontSize: FontSize.caption, fontWeight: '600' },
  infoTileVal: { fontSize: FontSize.body, fontWeight: '700', marginTop: 4 },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateSm: { fontSize: FontSize.caption },
  itemTitle: { fontSize: FontSize.titleSm, fontWeight: '700', marginTop: 6, lineHeight: 21 },
  itemExcerpt: { fontSize: FontSize.bodySm, marginTop: 4, lineHeight: 19 },
  itemStats: { fontSize: FontSize.caption, marginTop: 8, fontWeight: '600' },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingVal: { fontSize: FontSize.bodySm, fontWeight: '700' },
  tipBox: { marginTop: 10, padding: 10, borderRadius: 8, borderLeftWidth: 3 },
  tipLabel: { fontSize: FontSize.caption, fontWeight: '700', marginBottom: 2 },
  tipText: { fontSize: FontSize.bodySm, lineHeight: 18 },
});
