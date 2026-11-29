import React from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { studentReputationApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Màn hình hiển thị các quy tắc cộng/trừ điểm Karma đang hoạt động
export const ReputationRulesScreen: React.FC = () => {
  const { colors } = useTheme();

  const rulesQuery = useQuery({
    queryKey: ['reputation-rules'],
    queryFn: studentReputationApi.getRules,
  });

  const rules = (rulesQuery.data || []).filter((r) => r.is_active !== false);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Quy tắc điểm Karma" showBack showSearch={false} showNotifications={false} />
      <FlatList
        data={rules}
        keyExtractor={(item, idx) => String(item.rule_id || idx)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={rulesQuery.isRefetching}
            onRefresh={() => {
              rulesQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          rulesQuery.isLoading ? (
            <CardSkeletonList count={5} />
          ) : rulesQuery.isError ? (
            <ErrorState
              message={extractApiError(rulesQuery.error)}
              onRetry={() => rulesQuery.refetch()}
            />
          ) : (
            <EmptyState icon="award" title="Chưa có quy tắc Karma" />
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.topRow}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                {item.rule_name || item.action_type}
              </Text>
              <Badge
                label={`${item.karma_delta >= 0 ? '+' : ''}${item.karma_delta} Karma`}
                variant={item.karma_delta >= 0 ? 'success' : 'danger'}
                size="md"
              />
            </View>
            {item.description ? (
              <Text style={[styles.desc, { color: colors.textSecondary }]}>{item.description}</Text>
            ) : null}
            {item.daily_cap > 0 ? (
              <Text style={[styles.cap, { color: colors.textMuted }]}>
                Giới hạn mỗi ngày: tối đa {item.daily_cap} điểm
              </Text>
            ) : null}
          </Card>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  card: { marginBottom: 10 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  name: { fontSize: FontSize.bodyLg, fontWeight: '700', flex: 1 },
  desc: { fontSize: FontSize.bodySm, marginTop: 6, lineHeight: 19 },
  cap: { fontSize: FontSize.caption, marginTop: 6, fontWeight: '600' },
});
