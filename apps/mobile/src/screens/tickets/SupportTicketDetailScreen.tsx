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
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { studentSupportTicketApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';

type RouteP = RouteProp<RootStackParamList, 'SupportTicketDetail'>;

// Màn hình chi tiết phiếu hỗ trợ: xem thông tin, trao đổi phản hồi và đóng/mở lại phiếu
export const SupportTicketDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { ticketId } = route.params;

  const [replyText, setReplyText] = useState('');

  const ticketQuery = useQuery({
    queryKey: ['support-ticket', ticketId],
    queryFn: () => studentSupportTicketApi.getTicketById(ticketId),
  });

  // Gửi tin nhắn phản hồi mới vào phiếu hỗ trợ
  const replyMutation = useMutation({
    mutationFn: (msg: string) => studentSupportTicketApi.addReply(ticketId, msg),
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['support-ticket', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    onError: (err) => Alert.alert('Không thể gửi phản hồi', extractApiError(err)),
  });

  // Cập nhật trạng thái đóng hoặc mở lại phiếu hỗ trợ
  const statusMutation = useMutation({
    mutationFn: (nextStatus: 'OPEN' | 'CLOSED') =>
      studentSupportTicketApi.updateStatus(ticketId, nextStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-ticket', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    onError: (err) => Alert.alert('Lỗi', extractApiError(err)),
  });

  const ticket = ticketQuery.data;
  const replies = ticket?.replies || [];
  const isClosed = ticket?.status?.toUpperCase() === 'CLOSED';

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <HeaderBar
        title={ticket?.ticketCode || `Ticket #${ticketId}`}
        showBack
        showSearch={false}
        showNotifications={false}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={ticketQuery.isRefetching}
            onRefresh={() => {
              ticketQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {ticketQuery.isLoading ? (
          <CardSkeletonList count={3} />
        ) : ticketQuery.isError || !ticket ? (
          <ErrorState
            message={extractApiError(ticketQuery.error)}
            onRetry={() => ticketQuery.refetch()}
          />
        ) : (
          <>
            <Card style={{ marginBottom: 14 }}>
              <View style={styles.metaRow}>
                <Badge label={ticket.status} variant={isClosed ? 'neutral' : 'primary'} />
                <Badge label={ticket.category} variant="info" />
                <Badge label={ticket.priority} variant="warning" />
              </View>
              <Text style={[styles.subject, { color: colors.text }]}>{ticket.subject}</Text>
              {ticket.description ? (
                <Text style={[styles.desc, { color: colors.textSecondary }]}>
                  {ticket.description}
                </Text>
              ) : null}
              <View style={styles.statusActionRow}>
                <Text style={[styles.time, { color: colors.textMuted }]}>
                  Tạo lúc: {formatRelativeTime(ticket.createdAt)}
                </Text>
                <Button
                  title={isClosed ? 'Mở lại phiếu' : 'Đóng phiếu'}
                  variant="outline"
                  size="sm"
                  loading={statusMutation.isPending}
                  onPress={() => statusMutation.mutate(isClosed ? 'OPEN' : 'CLOSED')}
                />
              </View>
            </Card>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Trao đổi hỗ trợ ({replies.length})
            </Text>

            {replies.length === 0 ? (
              <Card>
                <Text style={[styles.emptyReply, { color: colors.textMuted }]}>
                  Chưa có phản hồi nào. Đội ngũ hỗ trợ sẽ sớm phản hồi yêu cầu của bạn.
                </Text>
              </Card>
            ) : (
              replies.map((r, idx) => {
                const isStaff = String(r.senderType || '').toUpperCase() === 'STAFF';
                return (
                  <Card
                    key={String(r.replyId ?? idx)}
                    style={[
                      styles.replyCard,
                      isStaff && {
                        borderColor: colors.primary,
                        backgroundColor: colors.primarySoft,
                      },
                    ]}
                  >
                    <View style={styles.replyHeader}>
                      <Text style={[styles.replyAuthor, { color: isStaff ? colors.primary : colors.text }]}>
                        {r.senderName || (isStaff ? 'FHub Support' : 'Bạn')}
                      </Text>
                      <Text style={[styles.time, { color: colors.textMuted }]}>
                        {formatRelativeTime(r.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.replyBody, { color: colors.text }]}>{r.body}</Text>
                  </Card>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {!isClosed && (
        <View
          style={[
            styles.composer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.text },
            ]}
            placeholder="Nhập nội dung phản hồi..."
            placeholderTextColor={colors.textMuted}
            value={replyText}
            onChangeText={setReplyText}
            multiline
          />
          <TouchableOpacity
            onPress={() => {
              if (replyText.trim()) replyMutation.mutate(replyText.trim());
            }}
            disabled={!replyText.trim() || replyMutation.isPending}
            style={[
              styles.sendBtn,
              {
                backgroundColor:
                  replyText.trim() && !replyMutation.isPending ? colors.primary : colors.border,
              },
            ]}
          >
            <Feather name="send" size={17} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  subject: { fontSize: FontSize.title, fontWeight: '800', marginTop: 10 },
  desc: { fontSize: FontSize.body, marginTop: 8, lineHeight: 21 },
  statusActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  time: { fontSize: FontSize.caption },
  sectionTitle: { fontSize: FontSize.titleSm, fontWeight: '800', marginBottom: 10 },
  emptyReply: { fontSize: FontSize.bodySm, textAlign: 'center', paddingVertical: 8 },
  replyCard: { marginBottom: 10 },
  replyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  replyAuthor: { fontSize: FontSize.bodySm, fontWeight: '700' },
  replyBody: { fontSize: FontSize.body, lineHeight: 21 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    padding: Spacing.md,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 100,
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
