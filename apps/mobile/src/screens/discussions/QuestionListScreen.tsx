import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { questionApi } from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime, stripHtmlAndMarkdown } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const QuestionListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors } = useTheme();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'solved' | 'unanswered'>('all');
  const [pageSize, setPageSize] = useState(20);

  const questionsQuery = useQuery({
    queryKey: ['questions', appliedSearch, pageSize],
    queryFn: () =>
      questionApi.getQuestions({
        search: appliedSearch || undefined,
        pageNumber: 1,
        pageSize,
      }),
  });

  const rawItems = questionsQuery.data?.items || [];
  const totalCount = questionsQuery.data?.totalCount || 0;

  const filteredItems = rawItems.filter((q) => {
    if (filterTab === 'solved') return q.hasBestAnswer;
    if (filterTab === 'unanswered') return q.answerCount === 0;
    return true;
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Hỏi đáp Q&A"
        showSearch
        showNotifications
        rightAction={
          <TouchableOpacity
            onPress={() => navigation.navigate('AskQuestion')}
            style={[styles.askBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="plus" size={16} color="#FFFFFF" />
            <Text style={styles.askBtnText}>Đặt câu hỏi</Text>
          </TouchableOpacity>
        }
      />

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => String(item.questionId)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={questionsQuery.isRefetching}
            onRefresh={() => {
              questionsQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Feather name="search" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Tìm kiếm câu hỏi thảo luận..."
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
                  <Feather name="x" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.filterRow}>
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'solved', label: 'Đã giải đáp' },
                  { id: 'unanswered', label: 'Chưa trả lời' },
                ] as const
              ).map((t) => {
                const active = filterTab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setFilterTab(t.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          questionsQuery.isLoading ? (
            <CardSkeletonList count={5} />
          ) : questionsQuery.isError ? (
            <ErrorState
              message={extractApiError(questionsQuery.error)}
              onRetry={() => questionsQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="help-circle"
              title="Chưa có câu hỏi nào"
              description="Hãy đặt câu hỏi đầu tiên để nhận sự hỗ trợ từ cộng đồng FHub."
              actionLabel="Đặt câu hỏi"
              onAction={() => navigation.navigate('AskQuestion')}
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() => navigation.navigate('QuestionDetail', { questionId: item.questionId })}
          >
            <View style={styles.metaRow}>
              {item.isPinned && <Badge label="Ghim" variant="warning" />}
              {item.hasBestAnswer ? (
                <Badge label="Đã có đáp án" variant="success" />
              ) : (
                <Badge label="Đang thảo luận" variant="purple" />
              )}
              <Text style={[styles.dateText, { color: colors.textMuted }]}>
                {formatRelativeTime(item.createdAt)}
              </Text>
            </View>

            <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
              {item.title}
            </Text>

            <Text style={[styles.excerpt, { color: colors.textSecondary }]} numberOfLines={3}>
              {stripHtmlAndMarkdown(item.body)}
            </Text>

            <View style={[styles.footer, { borderTopColor: colors.borderLight }]}>
              <Text style={[styles.author, { color: colors.textMuted }]} numberOfLines={1}>
                {item.isAnonymous
                  ? 'Ẩn danh'
                  : item.authorDisplayName || `Thành viên #${item.authorUserId || ''}`}
              </Text>
              <View style={styles.stats}>
                <View style={styles.statItem}>
                  <Ionicons name="arrow-up-circle-outline" size={15} color={colors.primary} />
                  <Text style={[styles.statText, { color: colors.textSecondary }]}>
                    {item.upvoteCount - item.downvoteCount}
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Feather name="message-square" size={13} color={colors.textSecondary} />
                  <Text style={[styles.statText, { color: colors.textSecondary }]}>
                    {item.answerCount}
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Feather name="eye" size={13} color={colors.textMuted} />
                  <Text style={[styles.statText, { color: colors.textMuted }]}>
                    {item.viewCount}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        )}
        ListFooterComponent={
          rawItems.length > 0 && rawItems.length < totalCount ? (
            <Button
              title="Tải thêm câu hỏi"
              variant="outline"
              onPress={() => setPageSize((p) => p + 20)}
              style={{ marginTop: 8 }}
            />
          ) : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  askBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
  },
  askBtnText: { color: '#FFFFFF', fontSize: FontSize.caption, fontWeight: '700' },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  headerBlock: { marginBottom: Spacing.md },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: FontSize.body },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  filterText: { fontSize: FontSize.caption, fontWeight: '700' },
  card: { marginBottom: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  dateText: { marginLeft: 'auto', fontSize: FontSize.caption },
  title: { fontSize: FontSize.titleSm, fontWeight: '700', lineHeight: 22 },
  excerpt: { fontSize: FontSize.bodySm, marginTop: 6, lineHeight: 19 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  author: { fontSize: FontSize.caption, fontWeight: '600', flex: 1, marginRight: 8 },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: FontSize.caption, fontWeight: '600' },
});
