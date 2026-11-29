import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Share,
} from 'react-native';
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
import { ReportContentModal } from '../../components/common/ReportContentModal';
import { RichContentView } from '../../components/common/RichContentView';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { articleApi } from '../../services/api/contentApi';
import { bookmarkApi, voteApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatShortDate, stripHtmlAndMarkdown } from '../../utils/formatters';

// Kiểu tham số route cho màn hình chi tiết bài viết
type RouteP = RouteProp<RootStackParamList, 'ArticleDetail'>;

// Màn hình hiển thị nội dung chi tiết bài viết cùng bình chọn, đánh dấu và báo cáo
export const ArticleDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { articleId } = route.params;
  const [reportVisible, setReportVisible] = useState(false);

  // Truy vấn thông tin chi tiết bài viết
  const articleQuery = useQuery({
    queryKey: ['article-detail', articleId],
    queryFn: () => articleApi.getArticleById(articleId),
  });

  // Truy vấn thống kê lượt bình chọn của bài viết
  const voteStatsQuery = useQuery({
    queryKey: ['vote-stats', 'ARTICLE', articleId],
    queryFn: () => voteApi.getStats('ARTICLE', articleId),
  });

  // Xử lý bình chọn hoặc hủy bình chọn nếu nhấn lại cùng trạng thái
  const voteMutation = useMutation({
    mutationFn: async (val: 1 | -1) => {
      if (voteStatsQuery.data?.myVoteValue === val) {
        await voteApi.removeVote('ARTICLE', articleId);
      } else {
        await voteApi.vote({ target_type: 'ARTICLE', target_id: articleId, vote_value: val });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vote-stats', 'ARTICLE', articleId] });
    },
    onError: (err) => toast.error('Lỗi bình chọn', extractApiError(err)),
  });

  // Lưu bài viết vào danh sách đánh dấu cá nhân
  const bookmarkMutation = useMutation({
    mutationFn: () => bookmarkApi.addBookmark('ARTICLE', articleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Đã lưu bài viết', 'Bài viết đã được lưu vào mục Đánh dấu.');
    },
    onError: (err) => toast.error('Không thể lưu', extractApiError(err)),
  });

  const article = articleQuery.data;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Chi tiết bài viết"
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

      {/* Nội dung chính của bài viết */}
      <ScrollView contentContainerStyle={styles.content}>
        {articleQuery.isLoading ? (
          <CardSkeletonList count={2} />
        ) : articleQuery.isError || !article ? (
          <ErrorState
            message={extractApiError(articleQuery.error)}
            onRetry={() => articleQuery.refetch()}
          />
        ) : (
          <Card>
            {article.coverImageUrl ? (
              <Image
                source={{ uri: article.coverImageUrl }}
                style={styles.cover}
                resizeMode="cover"
              />
            ) : null}

            <View style={styles.metaRow}>
              <Badge label={article.articleType || 'Bài viết'} variant="success" />
              <Text style={[styles.dateText, { color: colors.textMuted }]}>
                {formatShortDate(article.publishedAt || article.createdAt)}
              </Text>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{article.title}</Text>

            {article.summary ? (
              <Text style={[styles.summary, { color: colors.textSecondary }]}>
                {stripHtmlAndMarkdown(article.summary)}
              </Text>
            ) : null}

            <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />

            <RichContentView content={article.content || 'Nội dung đang được cập nhật.'} />

            {/* Thanh tương tác bình chọn và chia sẻ */}
            <View style={[styles.actionBar, { borderTopColor: colors.borderLight }]}>
              <VoteControl
                score={voteStatsQuery.data?.score ?? 0}
                userVote={(voteStatsQuery.data?.myVoteValue as 1 | -1 | null) ?? null}
                onUpvote={() => voteMutation.mutate(1)}
                onDownvote={() => voteMutation.mutate(-1)}
              />
              <TouchableOpacity
                style={styles.shareBtn}
                onPress={() => Share.share({ message: `${article.title} — FHub Community` })}
              >
                <Feather name="share-2" size={16} color={colors.primary} />
                <Text style={[styles.shareText, { color: colors.primary }]}>Chia sẻ</Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}
      </ScrollView>

      {/* Modal báo cáo nội dung vi phạm */}
      <ReportContentModal
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        targetType="ARTICLE"
        targetId={articleId}
        targetTitle={article?.title}
      />
    </View>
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
  cover: { width: '100%', height: 190, borderRadius: 10, marginBottom: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateText: { fontSize: FontSize.caption },
  title: { fontSize: FontSize.titleLg, fontWeight: '800', marginTop: 10, lineHeight: 28 },
  summary: { fontSize: FontSize.body, marginTop: 8, lineHeight: 21, fontStyle: 'italic' },
  divider: { height: 1, marginVertical: 14 },
  body: { fontSize: FontSize.bodyLg, lineHeight: 24 },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shareText: { fontSize: FontSize.bodySm, fontWeight: '700' },
});
