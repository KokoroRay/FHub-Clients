import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { seriesApi } from '../../services/api/contentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Kiểu Navigation và tham số route cho màn hình chi tiết Series
type NavProp = NativeStackNavigationProp<RootStackParamList>;
type RouteP = RouteProp<RootStackParamList, 'SeriesDetail'>;

// Màn hình hiển thị thông tin Series và danh sách các nội dung theo thứ tự
export const SeriesDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteP>();
  const { colors } = useTheme();
  const { seriesId } = route.params;

  // Truy vấn chi tiết Series cùng danh sách phần tử bên trong
  const seriesQuery = useQuery({
    queryKey: ['series-detail', seriesId],
    queryFn: () => seriesApi.getSeriesById(seriesId),
  });

  const series = seriesQuery.data;
  const items = series?.items || [];

  // Điều hướng tới màn hình chi tiết tương ứng theo loại nội dung trong Series
  const openSeriesItem = (contentType: string, contentId: number) => {
    const t = contentType.toUpperCase();
    if (t === 'ARTICLE') navigation.navigate('ArticleDetail', { articleId: contentId });
    else if (t === 'WORKFLOW') navigation.navigate('WorkflowDetail', { workflowId: contentId });
    else if (t === 'QUESTION') navigation.navigate('QuestionDetail', { questionId: contentId });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Chi tiết Series" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content}>
        {seriesQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : seriesQuery.isError || !series ? (
          <ErrorState
            message={extractApiError(seriesQuery.error)}
            onRetry={() => seriesQuery.refetch()}
          />
        ) : (
          <>
            {/* Thẻ thông tin tổng quan của Series */}
            <Card style={{ marginBottom: 14 }}>
              <Badge label={`Series • ${items.length} phần`} variant="purple" />
              <Text style={[styles.title, { color: colors.text }]}>{series.title}</Text>
              {series.description ? (
                <Text style={[styles.desc, { color: colors.textSecondary }]}>
                  {series.description}
                </Text>
              ) : null}
            </Card>

            {/* Danh sách các phần nội dung sắp xếp theo vị trí */}
            {items.length === 0 ? (
              <EmptyState icon="layers" title="Series chưa có nội dung nào" />
            ) : (
              items
                .slice()
                .sort((a, b) => a.position - b.position)
                .map((it, idx) => (
                  <Card
                    key={it.seriesItemId}
                    style={styles.itemCard}
                    onPress={() => openSeriesItem(it.contentType, it.contentId)}
                  >
                    <View style={styles.itemRow}>
                      <View style={[styles.posCircle, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.posText, { color: colors.primary }]}>{idx + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Badge label={it.contentType} variant="neutral" />
                        <Text style={[styles.itemTitle, { color: colors.text }]}>
                          {it.title || `${it.contentType} #${it.contentId}`}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={18} color={colors.textMuted} />
                    </View>
                  </Card>
                ))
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
  title: { fontSize: FontSize.titleLg, fontWeight: '800', marginTop: 8 },
  desc: { fontSize: FontSize.body, marginTop: 6, lineHeight: 21 },
  itemCard: { marginBottom: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  posCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posText: { fontSize: FontSize.bodySm, fontWeight: '800' },
  itemTitle: { fontSize: FontSize.body, fontWeight: '700', marginTop: 4 },
});
