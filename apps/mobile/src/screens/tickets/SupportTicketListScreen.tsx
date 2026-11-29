import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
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
import { studentSupportTicketApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Danh sách tab lọc phiếu hỗ trợ theo trạng thái xử lý
const STATUS_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'OPEN', label: 'Đang mở' },
  { id: 'IN_PROGRESS', label: 'Đang xử lý' },
  { id: 'RESOLVED', label: 'Đã giải quyết' },
  { id: 'CLOSED', label: 'Đã đóng' },
];

// Màn hình danh sách phiếu hỗ trợ của người dùng, hỗ trợ lọc theo trạng thái và tạo phiếu mới
export const SupportTicketListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors } = useTheme();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const ticketsQuery = useQuery({
    queryKey: ['support-tickets', statusFilter],
    queryFn: () =>
      studentSupportTicketApi.getMyTickets({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        pageSize: 30,
      }),
  });

  const tickets = ticketsQuery.data?.items || [];

  // Ánh xạ trạng thái phiếu sang màu hiển thị của Badge
  const getStatusVariant = (status: string) => {
    const s = status.toUpperCase();
    if (s === 'RESOLVED') return 'success' as const;
    if (s === 'IN_PROGRESS') return 'warning' as const;
    if (s === 'CLOSED') return 'neutral' as const;
    return 'primary' as const;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Phiếu hỗ trợ"
        showBack
        showSearch={false}
        showNotifications={false}
        rightAction={
          <TouchableOpacity
            onPress={() => navigation.navigate('CreateTicket')}
            style={[styles.newBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="plus" size={15} color="#FFFFFF" />
            <Text style={styles.newBtnText}>Tạo phiếu</Text>
          </TouchableOpacity>
        }
      />

      <View
        style={[
          styles.filterBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {STATUS_TABS.map((t) => {
            const active = statusFilter === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setStatusFilter(t.id)}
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
        data={tickets}
        keyExtractor={(item) => String(item.ticketId)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={ticketsQuery.isRefetching}
            onRefresh={() => {
              ticketsQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          ticketsQuery.isLoading ? (
            <CardSkeletonList count={4} />
          ) : ticketsQuery.isError ? (
            <ErrorState
              message={extractApiError(ticketsQuery.error)}
              onRetry={() => ticketsQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="life-buoy"
              title="Chưa có phiếu hỗ trợ nào"
              description="Gửi yêu cầu hỗ trợ nếu bạn cần giúp đỡ về tài khoản, học vụ hoặc báo lỗi."
              actionLabel="Tạo phiếu hỗ trợ"
              onAction={() => navigation.navigate('CreateTicket')}
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() => navigation.navigate('SupportTicketDetail', { ticketId: item.ticketId })}
          >
            <View style={styles.metaRow}>
              <Badge label={item.ticketCode || `TCK-${item.ticketId}`} variant="neutral" />
              <Badge label={item.status} variant={getStatusVariant(item.status)} />
              <Text style={[styles.time, { color: colors.textMuted }]}>
                {formatRelativeTime(item.updatedAt || item.createdAt)}
              </Text>
            </View>

            <Text style={[styles.subject, { color: colors.text }]} numberOfLines={2}>
              {item.subject}
            </Text>

            {item.description ? (
              <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}

            <View style={styles.footer}>
              <Text style={[styles.cat, { color: colors.textMuted }]}>
                Danh mục: {item.category} • Ưu tiên: {item.priority}
              </Text>
            </View>
          </Card>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
  },
  newBtnText: { color: '#FFFFFF', fontSize: FontSize.caption, fontWeight: '700' },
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
  card: { marginBottom: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { marginLeft: 'auto', fontSize: FontSize.caption },
  subject: { fontSize: FontSize.titleSm, fontWeight: '700', marginTop: 8 },
  desc: { fontSize: FontSize.bodySm, marginTop: 4, lineHeight: 19 },
  footer: { marginTop: 10 },
  cat: { fontSize: FontSize.caption, fontWeight: '600' },
});
