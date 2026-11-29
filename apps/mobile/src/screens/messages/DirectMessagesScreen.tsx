import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  RefreshControl,
  Alert,
  ActivityIndicator,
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
import { useToast } from '../../context/ToastContext';
import { directMessageApi } from '../../services/api/studentApi';
import { searchApi } from '../../services/api/searchApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime, getInitials } from '../../utils/formatters';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Màn hình danh sách tin nhắn trực tiếp, tìm kiếm hội thoại và quản lý người bị chặn
export const DirectMessagesScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [newChatModal, setNewChatModal] = useState(false);
  const [userSearchText, setUserSearchText] = useState('');
  const [blockedModal, setBlockedModal] = useState(false);

  const convQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: directMessageApi.getConversations,
  });

  const blockedQuery = useQuery({
    queryKey: ['blocked-users'],
    queryFn: directMessageApi.getBlockedUsers,
    enabled: blockedModal,
  });

  const userSearchQuery = useQuery({
    queryKey: ['dm-user-search', userSearchText],
    queryFn: () => searchApi.searchUsers(userSearchText.trim(), 12),
    enabled: newChatModal && userSearchText.trim().length >= 2,
  });

  // Tạo mới hoặc mở lại cuộc trò chuyện với người dùng được chọn
  const startChatMutation = useMutation({
    mutationFn: async (target: { userId: number; name: string; avatar?: string; code?: string }) => {
      const conv = await directMessageApi.createConversation(target.userId);
      const convId = String(conv?.conversation_id ?? conv?.conversationId ?? '');
      if (!convId) throw new Error('Không thể tạo cuộc trò chuyện.');
      return { convId, target };
    },
    onSuccess: ({ convId, target }) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setNewChatModal(false);
      setUserSearchText('');
      navigation.navigate('ChatDetail', {
        conversationId: convId,
        participantId: target.userId,
        participantName: target.name,
        participantAvatar: target.avatar,
        participantCode: target.code,
      });
    },
    onError: (err) => toast.error('Không thể mở hội thoại', extractApiError(err)),
  });

  const unblockMutation = useMutation({
    mutationFn: (blockId: string | number) => directMessageApi.unblockUser(blockId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blocked-users'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Đã bỏ chặn người dùng');
    },
    onError: (err) => toast.error('Lỗi', extractApiError(err)),
  });

  const conversations = convQuery.data || [];
  // Lọc danh sách cuộc trò chuyện theo tên, MSSV hoặc nội dung tin nhắn cuối
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.participantName.toLowerCase().includes(q) ||
        (c.participantCode || '').toLowerCase().includes(q) ||
        (c.lastMessage || '').toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  // Chuẩn hóa chuỗi xem trước của tin nhắn cuối theo loại nội dung
  const formatLastPreview = (msg?: string, type?: string) => {
    const t = String(type || '').toUpperCase();
    if (t === 'STICKER' || (msg && msg.startsWith('[Sticker]'))) return '[Sticker]';
    if (t === 'GIF' || (msg && msg.startsWith('[GIF]'))) return '[GIF / Sticker]';
    if (t === 'IMAGE') return '[Hình ảnh]';
    if (t === 'FILE') return '[Tệp đính kèm]';
    return msg || 'Bắt đầu cuộc trò chuyện';
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Tin nhắn"
        showBack={navigation.canGoBack()}
        showSearch={false}
        showNotifications={false}
        rightAction={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => setBlockedModal(true)}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="slash" size={17} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setNewChatModal(true)}
              style={[styles.iconBtn, { backgroundColor: colors.primary }]}
            >
              <Feather name="edit" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        }
      />

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <Feather name="search" size={15} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Tìm kiếm cuộc trò chuyện, MSSV..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Feather name="x" size={15} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.conversationId}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={convQuery.isRefetching}
            onRefresh={() => {
              convQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          convQuery.isLoading ? (
            <CardSkeletonList count={5} />
          ) : convQuery.isError ? (
            <ErrorState
              message={extractApiError(convQuery.error)}
              onRetry={() => convQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="message-circle"
              title="Chưa có cuộc trò chuyện nào"
              description="Nhấn biểu tượng soạn tin nhắn mới ở góc trên để tìm bạn học và nhắn tin."
              actionLabel="Nhắn tin mới"
              onAction={() => setNewChatModal(true)}
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() =>
              navigation.navigate('ChatDetail', {
                conversationId: item.conversationId,
                participantId: item.participantId,
                participantName: item.participantName,
                participantAvatar: item.participantAvatar,
                participantCode: item.participantCode,
              })
            }
          >
            <View style={styles.row}>
              {item.participantAvatar ? (
                <Image source={{ uri: item.participantAvatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatarFallback, { backgroundColor: colors.primary }]}>
                  <Text style={styles.avatarText}>{getInitials(item.participantName)}</Text>
                </View>
              )}

              <View style={{ flex: 1 }}>
                <View style={styles.topLine}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                      {item.participantName}
                    </Text>
                    {item.participantCode ? (
                      <Text style={[styles.codeTag, { color: colors.textMuted }]}>
                        {item.participantCode}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.time, { color: colors.textMuted }]}>
                    {formatRelativeTime(item.lastMessageAt)}
                  </Text>
                </View>
                <View style={styles.bottomLine}>
                  <Text
                    style={[
                      styles.lastMsg,
                      {
                        color: item.unreadCount > 0 ? colors.text : colors.textSecondary,
                        fontWeight: item.unreadCount > 0 ? '700' : '400',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {formatLastPreview(item.lastMessage, item.lastMessageType)}
                  </Text>
                  {item.unreadCount > 0 && (
                    <Badge label={String(item.unreadCount)} variant="primary" />
                  )}
                </View>
              </View>
            </View>
          </Card>
        )}
      />

      {/* Modal tạo cuộc trò chuyện mới */}
      <Modal
        visible={newChatModal}
        transparent
        animationType="slide"
        onRequestClose={() => setNewChatModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}>
          <View
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Cuộc trò chuyện mới</Text>
              <TouchableOpacity onPress={() => setNewChatModal(false)}>
                <Feather name="x" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, marginBottom: 12 },
              ]}
            >
              <Feather name="search" size={15} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Nhập tên hoặc MSSV (tối thiểu 2 ký tự)..."
                placeholderTextColor={colors.textMuted}
                value={userSearchText}
                onChangeText={setUserSearchText}
                autoFocus
              />
            </View>

            {userSearchQuery.isLoading ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
            ) : (
              <FlatList
                data={userSearchQuery.data?.results || []}
                keyExtractor={(item, idx) => `${item.entity_id}_${idx}`}
                style={{ maxHeight: 320 }}
                ListEmptyComponent={
                  <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                    {userSearchText.trim().length < 2
                      ? 'Nhập tên hoặc mã số sinh viên để tìm kiếm.'
                      : 'Không tìm thấy thành viên phù hợp.'}
                  </Text>
                }
                renderItem={({ item }) => {
                  const name = item.display_name || item.full_name || item.title || `User #${item.entity_id}`;
                  const userAvatar = item.avatar_url ? normalizeMediaUrl(item.avatar_url) : undefined;
                  return (
                    <TouchableOpacity
                      style={[styles.userRow, { borderBottomColor: colors.borderLight }]}
                      disabled={startChatMutation.isPending}
                      onPress={() =>
                        startChatMutation.mutate({
                          userId: item.entity_id,
                          name,
                          avatar: userAvatar,
                          code: item.student_code,
                        })
                      }
                    >
                      {userAvatar ? (
                        <Image source={{ uri: userAvatar }} style={styles.userAvatar} />
                      ) : (
                        <View style={[styles.userAvatar, { backgroundColor: colors.primaryLight }]}>
                          <Text style={[styles.userAvatarText, { color: colors.primary }]}>
                            {getInitials(name)}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.userName, { color: colors.text }]}>{name}</Text>
                        {item.student_code ? (
                          <Text style={[styles.userSub, { color: colors.textMuted }]}>
                            {item.student_code}
                          </Text>
                        ) : null}
                      </View>
                      <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Modal danh sách người dùng đã chặn */}
      <Modal
        visible={blockedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setBlockedModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}>
          <View
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Danh sách đã chặn</Text>
              <TouchableOpacity onPress={() => setBlockedModal(false)}>
                <Feather name="x" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {blockedQuery.isLoading ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
            ) : (blockedQuery.data || []).length === 0 ? (
              <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                Bạn chưa chặn người dùng nào.
              </Text>
            ) : (
              <FlatList
                data={blockedQuery.data || []}
                keyExtractor={(item, idx) => String(item.block_id ?? item.id ?? idx)}
                style={{ maxHeight: 300 }}
                renderItem={({ item }) => {
                  const blockId = item.block_id ?? item.id ?? item.blocked_account_id;
                  const label =
                    item.blocked_user_name ||
                    item.name ||
                    `Người dùng #${item.blocked_account_id ?? item.target_user_id ?? blockId}`;
                  return (
                    <View style={[styles.userRow, { borderBottomColor: colors.borderLight }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.userName, { color: colors.text }]}>{label}</Text>
                        {item.reason ? (
                          <Text style={[styles.userSub, { color: colors.textMuted }]}>
                            {item.reason}
                          </Text>
                        ) : null}
                      </View>
                      <Button
                        title="Bỏ chặn"
                        variant="outline"
                        size="sm"
                        loading={unblockMutation.isPending}
                        onPress={() => unblockMutation.mutate(blockId)}
                      />
                    </View>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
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
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: FontSize.bodySm },
  listContent: { padding: Spacing.lg, paddingBottom: 32 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: FontSize.body },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: FontSize.bodyLg, fontWeight: '700' },
  codeTag: { fontSize: 11, fontWeight: '600' },
  time: { fontSize: FontSize.caption },
  bottomLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  lastMsg: { fontSize: FontSize.bodySm, flex: 1 },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  modalCard: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.lg },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  modalTitle: { fontSize: FontSize.titleSm, fontWeight: '700' },
  emptyHint: { textAlign: 'center', paddingVertical: 20, fontSize: FontSize.bodySm },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  userAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { fontWeight: '800', fontSize: FontSize.bodySm },
  userName: { fontSize: FontSize.body, fontWeight: '600' },
  userSub: { fontSize: FontSize.caption, marginTop: 2 },
});
