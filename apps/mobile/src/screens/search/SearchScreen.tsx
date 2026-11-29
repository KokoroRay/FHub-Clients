import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { searchApi } from '../../services/api/searchApi';
import { SemanticEntityType, SemanticSearchResultItem } from '../../types';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, stripHtmlAndMarkdown } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RouteP = RouteProp<RootStackParamList, 'Search'>;

// Danh sách tab lọc theo loại thực thể tìm kiếm ngữ nghĩa
const ENTITY_TABS: Array<{ id: 'ALL' | SemanticEntityType; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'COURSE', label: 'Môn học' },
  { id: 'QUESTION', label: 'Hỏi đáp' },
  { id: 'ARTICLE', label: 'Bài viết' },
  { id: 'STUDY_MATERIAL', label: 'Tài liệu' },
  { id: 'USER', label: 'Thành viên' },
];

// Màn hình tìm kiếm thông minh (Semantic Search) với gợi ý tức thì và lọc theo loại nội dung
export const SearchScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const { colors } = useTheme();

  const [queryText, setQueryText] = useState(route.params?.initialQuery || '');
  const [debouncedQuery, setDebouncedQuery] = useState(route.params?.initialQuery || '');
  const [entityTab, setEntityTab] = useState<'ALL' | SemanticEntityType>('ALL');

  // Tự động trì hoãn 300ms (debounce) khi người dùng nhập từ khóa trước khi gọi API tìm kiếm
  useEffect(() => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setDebouncedQuery('');
      return;
    }
    const t = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 300);
    return () => clearTimeout(t);
  }, [queryText]);

  const searchQuery = useQuery({
    queryKey: ['ai-search', debouncedQuery, entityTab],
    queryFn: () =>
      searchApi.search({
        query: debouncedQuery,
        entity_types: entityTab === 'ALL' ? undefined : [entityTab],
        limit: 20,
        score_threshold: 0.16,
      }),
    enabled: debouncedQuery.length >= 2,
  });

  // Điều hướng tới màn hình chi tiết tương ứng với loại thực thể tìm thấy
  const handleOpenResult = (item: SemanticSearchResultItem) => {
    const type = String(item.entity_type).toUpperCase();
    if (type === 'COURSE') {
      navigation.navigate('CourseDetail', {
        courseId: item.entity_id,
        courseCode: item.course_code || String(item.entity_id),
      });
    } else if (type === 'QUESTION') {
      navigation.navigate('QuestionDetail', { questionId: item.entity_id });
    } else if (type === 'ARTICLE') {
      navigation.navigate('ArticleDetail', { articleId: item.entity_id });
    } else if (type === 'STUDY_MATERIAL') {
      navigation.navigate('StudyMaterialDetail', { materialId: item.entity_id });
    } else if (type === 'USER') {
      navigation.navigate('UserWall', { userId: item.entity_id });
    }
  };

  const results = searchQuery.data?.results || [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Tìm kiếm" showBack showSearch={false} showNotifications={false} />

      <View style={[styles.searchBoxWrap, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.searchInputRow, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <Feather name="search" size={17} color={colors.primary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Gõ để tự động đề xuất môn học, Q&A, bài viết..."
            placeholderTextColor={colors.textMuted}
            value={queryText}
            onChangeText={setQueryText}
            returnKeyType="search"
            autoFocus
          />
          {searchQuery.isFetching ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : queryText.length > 0 ? (
            <TouchableOpacity onPress={() => { setQueryText(''); setDebouncedQuery(''); }}>
              <Feather name="x-circle" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {ENTITY_TABS.map((t) => {
            const active = entityTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setEntityTab(t.id)}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.tabText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {debouncedQuery.length < 2 ? (
        <View style={styles.hintWrap}>
          <EmptyState
            icon="search"
            title="Tìm kiếm thông minh FHub"
            description="Chỉ cần gõ từ 2 ký tự trở lên (ví dụ: PRN231, SWP391, Clean Architecture...), hệ thống sẽ tự động gợi ý kết quả tức thì."
          />
        </View>
      ) : searchQuery.isLoading ? (
        <View style={styles.listPad}>
          <CardSkeletonList count={4} />
        </View>
      ) : searchQuery.isError ? (
        <View style={styles.listPad}>
          <ErrorState
            message={extractApiError(searchQuery.error)}
            onRetry={() => searchQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item, idx) => `${item.entity_type}_${item.entity_id}_${idx}`}
          contentContainerStyle={styles.listPad}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState
              icon="inbox"
              title="Không tìm thấy kết quả"
              description={`Không có gợi ý phù hợp cho "${debouncedQuery}".`}
            />
          }
          renderItem={({ item }) => {
            const type = String(item.entity_type).toUpperCase();
            const title =
              item.title ||
              (item.course_code ? `${item.course_code} — ${item.course_name || ''}` : '') ||
              item.display_name ||
              item.full_name ||
              `#${item.entity_id}`;
            const snippet = stripHtmlAndMarkdown(item.content_snippet || item.summary || '');

            return (
              <Card onPress={() => handleOpenResult(item)} style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <Badge
                    label={type}
                    variant={
                      type === 'COURSE'
                        ? 'primary'
                        : type === 'QUESTION'
                        ? 'purple'
                        : type === 'ARTICLE'
                        ? 'success'
                        : type === 'USER'
                        ? 'info'
                        : 'warning'
                    }
                  />
                  <Text style={[styles.scoreText, { color: colors.textMuted }]}>
                    {Math.round((item.score || 0) * 100)}% phù hợp
                  </Text>
                </View>
                <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={2}>
                  {title}
                </Text>
                {snippet ? (
                  <Text style={[styles.resultSnippet, { color: colors.textSecondary }]} numberOfLines={2}>
                    {snippet}
                  </Text>
                ) : null}
              </Card>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBoxWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: FontSize.body },
  tabs: { gap: 8, paddingTop: 10, paddingBottom: 4 },
  tabChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  tabText: { fontSize: FontSize.caption, fontWeight: '700' },
  hintWrap: { padding: Spacing.lg },
  listPad: { padding: Spacing.lg, gap: 12 },
  resultCard: { marginBottom: 10 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  scoreText: { fontSize: 11, fontWeight: '600' },
  resultTitle: { fontSize: FontSize.titleSm, fontWeight: '700' },
  resultSnippet: { fontSize: FontSize.bodySm, marginTop: 4, lineHeight: 18 },
});
