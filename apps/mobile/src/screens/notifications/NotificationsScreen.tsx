import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { notificationApi } from '../../services/api/studentApi';
import { NotificationItem } from '../../types';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Màn hình danh sách thông báo (lọc theo trạng thái đọc, đánh dấu đã đọc, xóa và điều hướng chi tiết)
export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const [tab, setTab] = useState<'all' | 'unread' | 'read'>('all');

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.getNotifications({ pageSize: 50 }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationApi.markAsRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã đánh dấu đọc tất cả');
    },
    onError: (err) => toast.error('Lỗi', extractApiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationApi.deleteNotification(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const items = notifQuery.data || [];
  const filtered = items.filter((n) => {
    if (tab === 'unread') return !n.isRead;
    if (tab === 'read') return n.isRead;
    return true;
  });

  // Xử lý nhấn thông báo: đánh dấu đã đọc và điều hướng tới màn hình đích theo targetType hoặc actionUrl
  const handlePressNotif = (n: NotificationItem) => {
    if (!n.isRead) {
      markReadMutation.mutate(n.id);
    }
    // Ưu tiên điều hướng theo targetType và targetId trực tiếp từ dữ liệu thông báo
    if (n.targetType && n.targetId) {
      if (n.targetType === 'QUESTION') {
        navigation.navigate('QuestionDetail', { questionId: n.targetId });
        return;
      } else if (n.targetType === 'ARTICLE') {
        navigation.navigate('ArticleDetail', { articleId: n.targetId });
        return;
      } else if (n.targetType === 'WORKFLOW') {
        navigation.navigate('WorkflowDetail', { workflowId: n.targetId });
        return;
      } else if (n.targetType === 'STUDY_MATERIAL') {
        navigation.navigate('StudyMaterialDetail', { materialId: n.targetId });
        return;
      }
    }
    // Fallback: phân tích đường dẫn actionUrl để suy ra màn hình và ID tương ứng
    const url = n.actionUrl || '';
    const match = url.match(/\/(discussions|questions|articles|workflows|materials|tickets)\/(\d+)/i);
    if (match) {
      const kind = match[1].toLowerCase();
      const id = Number(match[2]);
      if (kind === 'discussions' || kind === 'questions') {
        navigation.navigate('QuestionDetail', { questionId: id });
      } else if (kind === 'articles') {
        navigation.navigate('ArticleDetail', { articleId: id });
      } else if (kind === 'workflows') {
        navigation.navigate('WorkflowDetail', { workflowId: id });
      } else if (kind === 'materials') {
        navigation.navigate('StudyMaterialDetail', { materialId: id });
      } else if (kind === 'tickets') {
        navigation.navigate('SupportTicketDetail', { ticketId: id });
      }
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Thông báo"
        showBack
        showSearch={false}
        showNotifications={false}
        rightAction={
          items.some((n) => !n.isRead) ? (
            <TouchableOpacity
              onPress={() => markAllMutation.mutate()}
              style={[styles.readAllBtn, { backgroundColor: colors.primaryLight }]}
            >
              <Text style={[styles.readAllText, { color: colors.primary }]}>Đọc tất cả</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View
        style={[
          styles.tabsRow,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        {(
          [
            { id: 'all', label: `Tất cả (${items.length})` },
            { id: 'unread', label: `Chưa đọc (${items.filter((i) => !i.isRead).length})` },
            { id: 'read', label: 'Đã đọc' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => setTab(t.id)}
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
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={notifQuery.isRefetching}
            onRefresh={() => {
              notifQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          notifQuery.isLoading ? (
            <CardSkeletonList count={5} />
          ) : notifQuery.isError ? (
            <ErrorState
              message={extractApiError(notifQuery.error)}
              onRetry={() => notifQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="bell"
              title="Không có thông báo nào"
              description="Các cập nhật mới về câu hỏi, bài viết và tin nhắn sẽ hiển thị tại đây."
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={[
              styles.card,
              !item.isRead && {
                borderColor: colors.primary,
                backgroundColor: colors.primarySoft,
              },
            ]}
            onPress={() => handlePressNotif(item)}
          >
            <View style={styles.row}>
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: item.isRead ? colors.surfaceSubtle : colors.primaryLight },
                ]}
              >
                <Feather
                  name="bell"
                  size={16}
                  color={item.isRead ? colors.textMuted : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                {item.message ? (
                  <Text style={[styles.msg, { color: colors.textSecondary }]} numberOfLines={3}>
                    {item.message}
                  </Text>
                ) : null}
                <Text style={[styles.time, { color: colors.textMuted }]}>
                  {formatRelativeTime(item.createdAt)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => deleteMutation.mutate(item.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather name="trash-2" size={15} color={colors.textMuted} />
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
  readAllBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: BorderRadius.pill },
  readAllText: { fontSize: FontSize.caption, fontWeight: '700' },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  tabChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  tabText: { fontSize: FontSize.caption, fontWeight: '700' },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FontSize.body, fontWeight: '700' },
  msg: { fontSize: FontSize.bodySm, marginTop: 3, lineHeight: 19 },
  time: { fontSize: FontSize.caption, marginTop: 6 },
});
