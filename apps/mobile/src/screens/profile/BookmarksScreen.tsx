import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { bookmarkApi } from '../../services/api/studentApi';
import { BookmarkItem } from '../../types';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Danh sách tab lọc theo loại nội dung đã đánh dấu
const FILTER_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'QUESTION', label: 'Hỏi đáp' },
  { id: 'ARTICLE', label: 'Bài viết' },
  { id: 'WORKFLOW', label: 'Workflows' },
  { id: 'STUDY_MATERIAL', label: 'Tài liệu' },
];

// Màn hình quản lý các mục đã đánh dấu (Bookmarks) theo phân loại
export const BookmarksScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [filterType, setFilterType] = useState('ALL');

  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks', filterType],
    queryFn: () => bookmarkApi.getBookmarks(filterType === 'ALL' ? undefined : filterType),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => bookmarkApi.removeBookmark(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
    },
    onError: (err) => Alert.alert('Lỗi', extractApiError(err)),
  });

  // Điều hướng sang màn hình chi tiết tương ứng với loại bookmark
  const openBookmark = (b: BookmarkItem) => {
    const t = b.targetType.toUpperCase();
    if (t.includes('QUESTION')) navigation.navigate('QuestionDetail', { questionId: b.targetId });
    else if (t.includes('ARTICLE')) navigation.navigate('ArticleDetail', { articleId: b.targetId });
    else if (t.includes('WORKFLOW')) navigation.navigate('WorkflowDetail', { workflowId: b.targetId });
    else if (t.includes('MATERIAL'))
      navigation.navigate('StudyMaterialDetail', { materialId: b.targetId });
  };

  const items = bookmarksQuery.data || [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Mục đã đánh dấu" showBack showSearch={false} showNotifications={false} />

      <View
        style={[
          styles.filterBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTER_TABS.map((t) => {
            const active = filterType === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setFilterType(t.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.bookmarkId}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={bookmarksQuery.isRefetching}
            onRefresh={() => {
              bookmarksQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          bookmarksQuery.isLoading ? (
            <CardSkeletonList count={4} />
          ) : bookmarksQuery.isError ? (
            <ErrorState
              message={extractApiError(bookmarksQuery.error)}
              onRetry={() => bookmarksQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="bookmark"
              title="Chưa có mục nào được lưu"
              description="Nhấn biểu tượng đánh dấu trên bài viết, câu hỏi hoặc tài liệu để xem lại nhanh tại đây."
            />
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => openBookmark(item)}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <View style={styles.metaRow}>
                  <Badge label={item.targetType} variant="primary" />
                  <Text style={[styles.time, { color: colors.textMuted }]}>
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.title, { color: colors.text }]}>
                  {item.title || `${item.targetType} #${item.targetId}`}
                </Text>
                {item.note ? (
                  <Text style={[styles.note, { color: colors.textSecondary }]} numberOfLines={2}>
                    {item.note}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => removeMutation.mutate(item.bookmarkId)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather name="trash-2" size={17} color={colors.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  filterBar: { paddingVertical: Spacing.sm, borderBottomWidth: 1 },
  filterRow: { paddingHorizontal: Spacing.lg, gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { fontSize: FontSize.caption },
  title: { fontSize: FontSize.bodyLg, fontWeight: '700', marginTop: 6 },
  note: { fontSize: FontSize.bodySm, marginTop: 4 },
});
