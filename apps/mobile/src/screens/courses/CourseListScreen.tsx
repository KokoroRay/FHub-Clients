import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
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
import { CourseNode } from '../../types';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Màn hình danh sách môn học (Course Hub) hỗ trợ tìm kiếm và theo dõi môn
export const CourseListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  // State tìm kiếm và số lượng môn hiển thị theo phân trang
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [pageSize, setPageSize] = useState(24);

  // Truy vấn danh sách môn học theo từ khóa tìm kiếm
  const coursesQuery = useQuery({
    queryKey: ['courses', appliedSearch, pageSize],
    queryFn: () =>
      taxonomyApi.getCourses({
        search: appliedSearch || undefined,
        pageNumber: 1,
        pageSize,
      }),
  });

  // Bật/tắt theo dõi môn học trực tiếp trên thẻ
  const followMutation = useMutation({
    mutationFn: async (course: CourseNode) => {
      if (course.isFollowing) {
        await taxonomyApi.unfollowCourse(course.courseId);
      } else {
        await taxonomyApi.followCourse(course.courseId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (err) => {
      Alert.alert('Lỗi theo dõi môn học', extractApiError(err));
    },
  });

  const courses = coursesQuery.data?.items || [];
  const totalCount = coursesQuery.data?.totalCount || 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Course Hub"
        showSearch
        showMessages
        showNotifications
      />

      <FlatList
        data={courses}
        keyExtractor={(item) => String(item.courseId)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching}
            onRefresh={() => {
              coursesQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.titleRow}>
              <Text style={[styles.pageTitle, { color: colors.text }]}>Course Hub</Text>
              <Badge label={`${courses.length} / ${totalCount} môn học`} variant="primary" size="md" />
            </View>
            <Text style={[styles.pageSub, { color: colors.textSecondary }]}>
              Không gian học thuật & theo dõi môn học tại Đại học FPT.
            </Text>

            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Feather name="search" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Tìm theo mã môn (PRN231, SWP391...) hoặc tên môn..."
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
          </View>
        }
        ListEmptyComponent={
          coursesQuery.isLoading ? (
            <CardSkeletonList count={5} />
          ) : coursesQuery.isError ? (
            <ErrorState
              message={extractApiError(coursesQuery.error)}
              onRetry={() => coursesQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="book-open"
              title="Không tìm thấy môn học"
              description="Thử nhập mã môn khác hoặc xóa từ khóa tìm kiếm."
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.courseCard}
            onPress={() =>
              navigation.navigate('CourseDetail', {
                courseId: item.courseId,
                courseCode: item.code,
              })
            }
          >
            <View style={styles.cardTopRow}>
              <Badge label={item.code} variant="primary" size="md" />
              <TouchableOpacity
                onPress={() => followMutation.mutate(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={item.isFollowing ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={item.isFollowing ? colors.primary : colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            <Text style={[styles.courseName, { color: colors.text }]} numberOfLines={2}>
              {item.name}
            </Text>

            {item.description ? (
              <Text
                style={[styles.courseDesc, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {item.description}
              </Text>
            ) : null}

            <View style={styles.metaLine}>
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {item.credits} Tín chỉ
              </Text>
              <Text style={[styles.metaDot, { color: colors.textMuted }]}>•</Text>
              <Ionicons name="star" size={13} color={colors.warning} />
              <Text style={[styles.metaText, { color: colors.warning, fontWeight: '600' }]}>
                {item.averageRating ? item.averageRating.toFixed(1) : 'Chưa có đánh giá'}
              </Text>
            </View>

            {item.tags.length > 0 && (
              <View style={styles.tagsWrap}>
                {item.tags.slice(0, 2).map((tag) => (
                  <Badge key={tag} label={tag} variant="info" />
                ))}
              </View>
            )}

            <View style={[styles.cardBottom, { borderTopColor: colors.borderLight }]}>
              <View style={styles.followersRow}>
                <Feather name="users" size={13} color={colors.textMuted} />
                <Text style={[styles.followersText, { color: colors.textMuted }]}>
                  {item.followersCount} người theo dõi
                </Text>
              </View>
              <View style={styles.viewLink}>
                <Text style={[styles.viewLinkText, { color: colors.primary }]}>
                  Xem chi tiết
                </Text>
                <Feather name="arrow-right" size={13} color={colors.primary} />
              </View>
            </View>
          </Card>
        )}
        ListFooterComponent={
          courses.length > 0 && courses.length < totalCount ? (
            <Button
              title={`Tải thêm môn học (${courses.length}/${totalCount})`}
              variant="outline"
              onPress={() => setPageSize((prev) => prev + 24)}
              style={{ marginTop: 8, marginBottom: 16 }}
            />
          ) : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  headerBlock: { marginBottom: Spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  pageTitle: { fontSize: FontSize.header, fontWeight: '800' },
  pageSub: { fontSize: FontSize.bodySm, marginBottom: Spacing.md, lineHeight: 19 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: FontSize.body },
  courseCard: { marginBottom: 12 },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  courseName: { fontSize: FontSize.titleSm, fontWeight: '700', lineHeight: 22 },
  courseDesc: { fontSize: FontSize.bodySm, marginTop: 5, lineHeight: 19 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  metaText: { fontSize: FontSize.bodySm },
  metaDot: { fontSize: FontSize.bodySm },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  followersRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  followersText: { fontSize: FontSize.caption },
  viewLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewLinkText: { fontSize: FontSize.bodySm, fontWeight: '700' },
});
