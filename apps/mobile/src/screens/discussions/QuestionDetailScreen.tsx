import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { VoteControl } from '../../components/common/VoteControl';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { ReportContentModal } from '../../components/common/ReportContentModal';
import { RichContentView } from '../../components/common/RichContentView';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { questionApi } from '../../services/api/contentApi';
import { bookmarkApi, voteApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime, stripHtmlAndMarkdown } from '../../utils/formatters';

type RouteP = RouteProp<RootStackParamList, 'QuestionDetail'>;

// Màn hình chi tiết câu hỏi, danh sách câu trả lời, bình luận và khung soạn phản hồi
export const QuestionDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { currentUser } = useAuth();
  const { questionId } = route.params;

  // State quản lý khung soạn thảo (trả lời / bình luận), chế độ ẩn danh và modal báo cáo
  const [answerText, setAnswerText] = useState('');
  const [composerMode, setComposerMode] = useState<'answer' | 'comment'>('answer');
  const [isAnonymousReply, setIsAnonymousReply] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);

  // Truy vấn thông tin câu hỏi, câu trả lời, bình luận và thống kê bình chọn
  const questionQuery = useQuery({
    queryKey: ['question-detail', questionId],
    queryFn: () => questionApi.getQuestionById(questionId),
  });

  const answersQuery = useQuery({
    queryKey: ['question-answers', questionId],
    queryFn: () => questionApi.getAnswers(questionId),
  });

  const commentsQuery = useQuery({
    queryKey: ['question-comments', questionId],
    queryFn: () => questionApi.getQuestionComments(questionId),
  });

  const voteStatsQuery = useQuery({
    queryKey: ['vote-stats', 'QUESTION', questionId],
    queryFn: () => voteApi.getStats('QUESTION', questionId),
  });

  // Bình chọn hoặc hủy bình chọn cho câu hỏi
  const voteMutation = useMutation({
    mutationFn: async (val: 1 | -1) => {
      if (voteStatsQuery.data?.myVoteValue === val) {
        await voteApi.removeVote('QUESTION', questionId);
      } else {
        await voteApi.vote({ target_type: 'QUESTION', target_id: questionId, vote_value: val });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vote-stats', 'QUESTION', questionId] });
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
    },
    onError: (err) => toast.error('Lỗi bình chọn', extractApiError(err)),
  });

  // Lưu câu hỏi vào danh sách dấu trang cá nhân
  const bookmarkMutation = useMutation({
    mutationFn: () => bookmarkApi.addBookmark('QUESTION', questionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Đã lưu câu hỏi', 'Câu hỏi đã được thêm vào danh sách đánh dấu.');
    },
    onError: (err) => toast.error('Không thể lưu', extractApiError(err)),
  });

  // Gửi câu trả lời hoặc bình luận mới tùy theo chế độ khung soạn thảo
  const createAnswerMutation = useMutation({
    mutationFn: async (body: string): Promise<any> =>
      composerMode === 'comment'
        ? questionApi.createQuestionComment(questionId, { body, isAnonymous: isAnonymousReply })
        : questionApi.createAnswer(questionId, { body, isAnonymous: isAnonymousReply }),
    onSuccess: () => {
      setAnswerText('');
      queryClient.invalidateQueries({ queryKey: ['question-answers', questionId] });
      queryClient.invalidateQueries({ queryKey: ['question-comments', questionId] });
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
      toast.success(composerMode === 'comment' ? 'Đã gửi bình luận' : 'Đã đăng câu trả lời');
    },
    onError: (err) => toast.error('Không thể gửi nội dung', extractApiError(err)),
  });

  // Bình chọn cho một câu trả lời cụ thể
  const voteAnswerMutation = useMutation({
    mutationFn: ({ answerId, value }: { answerId: number; value: 1 | -1 }) =>
      voteApi.vote({ target_type: 'ANSWER', target_id: answerId, vote_value: value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-answers', questionId] });
    },
    onError: (err) => Alert.alert('Lỗi bình chọn', extractApiError(err)),
  });

  // Chọn đáp án tốt nhất (chỉ dành cho tác giả câu hỏi)
  const markBestMutation = useMutation({
    mutationFn: (answerId: number) => questionApi.markBestAnswer(questionId, answerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-answers', questionId] });
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
    },
    onError: (err) => Alert.alert('Lỗi', extractApiError(err)),
  });

  const question = questionQuery.data;
  const answers = answersQuery.data || [];
  const comments = commentsQuery.data || [];
  const isOwner = Boolean(
    question?.authorUserId && currentUser?.userId && Number(question.authorUserId) === Number(currentUser.userId)
  );

  // Xử lý nhấn nút gửi câu trả lời / bình luận
  const handleSendAnswer = () => {
    if (!answerText.trim()) return;
    createAnswerMutation.mutate(answerText.trim());
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <HeaderBar
        title="Chi tiết câu hỏi"
        showBack
        showSearch={false}
        showNotifications={false}
        rightAction={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => bookmarkMutation.mutate()}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Ionicons name="bookmark-outline" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setReportVisible(true)}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="flag" size={17} color={colors.danger} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={questionQuery.isRefetching || answersQuery.isRefetching}
            onRefresh={() => {
              questionQuery.refetch();
              answersQuery.refetch();
              voteStatsQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {questionQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : questionQuery.isError || !question ? (
          <ErrorState
            message={extractApiError(questionQuery.error)}
            onRetry={() => questionQuery.refetch()}
          />
        ) : (
          <>
            <Card style={styles.questionCard}>
              <View style={styles.metaRow}>
                {question.hasBestAnswer ? (
                  <Badge label="Đã có đáp án" variant="success" />
                ) : (
                  <Badge label="Đang mở" variant="purple" />
                )}
                <Text style={[styles.dateText, { color: colors.textMuted }]}>
                  {formatRelativeTime(question.createdAt)}
                </Text>
              </View>

              <Text style={[styles.title, { color: colors.text }]}>{question.title}</Text>
              <Text style={[styles.authorLine, { color: colors.textSecondary }]}>
                Đăng bởi:{' '}
                {question.isAnonymous
                  ? 'Ẩn danh'
                  : question.authorDisplayName || `Thành viên #${question.authorUserId || ''}`}
              </Text>

              <RichContentView content={question.body} />

              <View style={[styles.voteBar, { borderTopColor: colors.borderLight }]}>
                <VoteControl
                  score={voteStatsQuery.data?.score ?? question.upvoteCount - question.downvoteCount}
                  userVote={(voteStatsQuery.data?.myVoteValue as 1 | -1 | null) ?? null}
                  onUpvote={() => voteMutation.mutate(1)}
                  onDownvote={() => voteMutation.mutate(-1)}
                  disabled={voteMutation.isPending}
                />
                <Text style={[styles.statMeta, { color: colors.textMuted }]}>
                  {question.viewCount} lượt xem • {answers.length} câu trả lời
                </Text>
              </View>
            </Card>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Câu trả lời ({answers.length})
            </Text>

            {answers.length === 0 ? (
              <EmptyState
                icon="message-square"
                title="Chưa có câu trả lời nào"
                description="Hãy đóng góp câu trả lời của bạn ở khung bên dưới."
              />
            ) : (
              answers.map((ans) => (
                <Card
                  key={ans.answerId}
                  style={[
                    styles.answerCard,
                    ans.isBestAnswer && { borderColor: colors.success, borderWidth: 1.5 },
                  ]}
                >
                  <View style={styles.metaRow}>
                    <Text style={[styles.ansAuthor, { color: colors.text }]}>
                      {ans.isAnonymous
                        ? 'Ẩn danh'
                        : ans.authorDisplayName || `Thành viên #${ans.authorUserId || ''}`}
                    </Text>
                    {ans.isBestAnswer && <Badge label="Đáp án tốt nhất" variant="success" />}
                    {ans.isModeratorVerified && <Badge label="Mod xác thực" variant="primary" />}
                  </View>

                  <View style={{ marginTop: 8 }}>
                    <RichContentView content={ans.body} />
                  </View>

                  <View style={styles.ansFooter}>
                    <VoteControl
                      score={(ans.upvoteCount || 0) - (ans.downvoteCount || 0)}
                      onUpvote={() => voteAnswerMutation.mutate({ answerId: ans.answerId, value: 1 })}
                      onDownvote={() => voteAnswerMutation.mutate({ answerId: ans.answerId, value: -1 })}
                      disabled={voteAnswerMutation.isPending}
                    />
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {formatRelativeTime(ans.createdAt)}
                    </Text>
                    {isOwner && !ans.isBestAnswer && (
                      <TouchableOpacity
                        onPress={() => markBestMutation.mutate(ans.answerId)}
                        style={[styles.bestBtn, { backgroundColor: colors.successLight }]}
                      >
                        <Feather name="check-circle" size={13} color={colors.success} />
                        <Text style={[styles.bestBtnText, { color: colors.success }]}>
                          Chọn đáp án tốt nhất
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </Card>
              ))
            )}

            {/* Danh sách bình luận câu hỏi */}
            {comments.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Bình luận ({comments.length})
                </Text>
                {comments.map((c) => (
                  <Card key={c.commentId} style={{ marginBottom: 8, padding: 12 }}>
                    <View style={styles.metaRow}>
                      <Text style={[styles.ansAuthor, { color: colors.text }]}>
                        {c.isAnonymous ? 'Ẩn danh' : c.authorDisplayName || `Thành viên #${c.authorUserId || ''}`}
                      </Text>
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatRelativeTime(c.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.body, { color: colors.textSecondary, marginTop: 4 }]}>
                      {stripHtmlAndMarkdown(c.body)}
                    </Text>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Khung soạn thảo câu trả lời / bình luận có đệm Safe Area */}
      {!question?.areCommentsLocked && (
        <View
          style={[
            styles.composerOuter,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          <View style={styles.composerModeRow}>
            <TouchableOpacity
              onPress={() => setComposerMode('answer')}
              style={[
                styles.modePill,
                {
                  backgroundColor: composerMode === 'answer' ? colors.primaryLight : colors.surfaceSubtle,
                  borderColor: composerMode === 'answer' ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: composerMode === 'answer' ? colors.primary : colors.textSecondary }}>
                Trả lời
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setComposerMode('comment')}
              style={[
                styles.modePill,
                {
                  backgroundColor: composerMode === 'comment' ? colors.primaryLight : colors.surfaceSubtle,
                  borderColor: composerMode === 'comment' ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: composerMode === 'comment' ? colors.primary : colors.textSecondary }}>
                Bình luận
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setIsAnonymousReply((v) => !v)}
              style={[
                styles.modePill,
                {
                  marginLeft: 'auto',
                  backgroundColor: isAnonymousReply ? colors.purpleLight : colors.surfaceSubtle,
                  borderColor: isAnonymousReply ? colors.purple : colors.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: isAnonymousReply ? colors.purple : colors.textSecondary }}>
                {isAnonymousReply ? 'Ẩn danh: Bật' : 'Ẩn danh'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.composer}>
            <TextInput
              style={[
                styles.composerInput,
                { backgroundColor: colors.surfaceSubtle, color: colors.text, borderColor: colors.border },
              ]}
              placeholder={composerMode === 'comment' ? 'Viết bình luận...' : 'Viết câu trả lời của bạn...'}
              placeholderTextColor={colors.textMuted}
              value={answerText}
              onChangeText={setAnswerText}
              multiline
            />
            <TouchableOpacity
              onPress={handleSendAnswer}
              disabled={!answerText.trim() || createAnswerMutation.isPending}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    answerText.trim() && !createAnswerMutation.isPending
                      ? colors.primary
                      : colors.border,
                },
              ]}
            >
              <Feather name="send" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ReportContentModal
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        targetType="QUESTION"
        targetId={questionId}
        targetTitle={question?.title}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  questionCard: { marginBottom: Spacing.lg },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  dateText: { fontSize: FontSize.caption, marginLeft: 'auto' },
  title: { fontSize: FontSize.titleLg, fontWeight: '800', marginTop: 10, lineHeight: 26 },
  authorLine: { fontSize: FontSize.caption, marginTop: 6, marginBottom: 12 },
  body: { fontSize: FontSize.body, lineHeight: 22 },
  voteBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  statMeta: { fontSize: FontSize.caption, fontWeight: '600' },
  sectionTitle: { fontSize: FontSize.titleSm, fontWeight: '800', marginBottom: 10 },
  answerCard: { marginBottom: 12 },
  ansAuthor: { fontSize: FontSize.bodySm, fontWeight: '700' },
  ansFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  bestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.pill,
  },
  bestBtnText: { fontSize: FontSize.caption, fontWeight: '700' },
  composerOuter: {
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: Spacing.md,
  },
  composerModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  composerInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 110,
    fontSize: FontSize.body,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
