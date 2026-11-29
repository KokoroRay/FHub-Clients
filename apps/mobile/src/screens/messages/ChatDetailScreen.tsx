import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  Modal,
  StyleSheet,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
  Linking,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { EmptyState } from '../../components/common/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { directMessageApi, profileApi } from '../../services/api/studentApi';
import { apiClient } from '../../services/api/client';
import { contentMediaApi } from '../../services/api/contentApi';
import {
  ALL_STICKERS,
  STICKER_CATEGORIES,
  StickerCategory,
  StickerItem,
  suggestStickersForText,
} from '../../constants/stickers';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, getInitials } from '../../utils/formatters';
import { normalizeMediaUrl } from '../../utils/mediaUtils';

type RouteP = RouteProp<RootStackParamList, 'ChatDetail'>;
type NavP = NativeStackNavigationProp<RootStackParamList>;

// Định dạng giờ:phút (HH:mm) từ chuỗi thời gian ISO
function formatClockTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

// Kiểm tra media có phải sticker nền trong suốt hay không
function isTransparentSticker(url?: string, messageType?: string): boolean {
  if (messageType === 'STICKER') return true;
  if (!url) return false;
  return url.includes('fonts.gstatic.com/s/e/notoemoji');
}

// Màn hình chi tiết cuộc trò chuyện trực tiếp (hỗ trợ văn bản, ảnh, tệp, sticker/GIF)
export const ChatDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavP>();
  const route = useRoute<RouteP>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const toast = useToast();
  const { currentUser } = useAuth();
  const {
    conversationId,
    participantId,
    participantName: initialName,
    participantAvatar: initialAvatar,
    participantCode: initialCode,
  } = route.params;

  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [stickerModal, setStickerModal] = useState(false);
  const [stickerCategory, setStickerCategory] = useState<StickerCategory>('trending');
  const [stickerSearch, setStickerSearch] = useState('');
  const [remoteStickers, setRemoteStickers] = useState<StickerItem[]>([]);
  const [loadingRemoteStickers, setLoadingRemoteStickers] = useState(false);
  const [moreSheetVisible, setMoreSheetVisible] = useState(false);
  const [mediaModal, setMediaModal] = useState(false);
  const [mediaTab, setMediaTab] = useState<'images' | 'files'>('images');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Tải thông tin thực của đối phương (tên, avatar, MSSV) để hiển thị chính xác ở header và tin nhắn
  const partnerQuery = useQuery({
    queryKey: ['chat-partner-profile', participantId],
    enabled: Boolean(participantId),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      let fullName = '';
      let avatarUrl = '';
      let studentCode = '';

      try {
        const prof = await profileApi.getProfile(participantId!);
        if (prof) {
          fullName = prof.fullName || prof.displayName || prof.name || '';
          avatarUrl = prof.avatarUrl || prof.avatar || '';
          studentCode = prof.studentCode || prof.mssv || '';
        }
      } catch {}

      if (!fullName || !avatarUrl) {
        try {
          const res = await apiClient.get<any>(`/api/users/${participantId}`);
          const u = res.data?.data ?? res.data;
          if (u) {
            fullName = fullName || u.fullName || u.displayName || u.name || '';
            avatarUrl = avatarUrl || (u.avatarUrl ? normalizeMediaUrl(u.avatarUrl) : '');
            studentCode = studentCode || u.studentCode || '';
          }
        } catch {}
      }

      return {
        fullName,
        avatarUrl: avatarUrl ? normalizeMediaUrl(avatarUrl) : undefined,
        studentCode,
      };
    },
  });

  const partnerName = partnerQuery.data?.fullName || initialName || 'Thành viên FHub';
  const partnerAvatar = partnerQuery.data?.avatarUrl || (initialAvatar ? normalizeMediaUrl(initialAvatar) : undefined);
  const partnerCode = partnerQuery.data?.studentCode || initialCode;

  // Lấy danh sách tin nhắn và tự động đồng bộ mỗi 5 giây
  const messagesQuery = useQuery({
    queryKey: ['messages', conversationId],
    queryFn: () => directMessageApi.getMessages(conversationId),
    refetchInterval: 5000,
  });

  // Gửi tin nhắn mới (văn bản, ảnh, tệp hoặc GIF/sticker)
  const sendMutation = useMutation({
    mutationFn: (
      payload: string | { body?: string; messageType?: string; attachmentUrl?: string }
    ) => directMessageApi.sendMessage(conversationId, payload),
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    },
    onError: (err) => toast.error('Không thể gửi tin nhắn', extractApiError(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (msgId: string) => directMessageApi.deleteMessage(conversationId, msgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      toast.info('Đã thu hồi tin nhắn');
    },
    onError: (err) => toast.error('Không thể thu hồi', extractApiError(err)),
  });

  const blockMutation = useMutation({
    mutationFn: () => {
      if (!participantId) throw new Error('Không xác định được người dùng.');
      return directMessageApi.blockUser(participantId, 'Chặn tin nhắn trực tiếp');
    },
    onSuccess: () => {
      setMoreSheetVisible(false);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Đã chặn người dùng', `Bạn đã chặn tin nhắn từ ${partnerName}.`);
    },
    onError: (err) => toast.error('Lỗi', extractApiError(err)),
  });

  const deleteConvMutation = useMutation({
    mutationFn: () => directMessageApi.deleteConversation(conversationId),
    onSuccess: () => {
      setMoreSheetVisible(false);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.info('Đã xóa cuộc trò chuyện');
      navigation.goBack();
    },
    onError: (err) => toast.error('Lỗi', extractApiError(err)),
  });

  const messages = messagesQuery.data || [];

  const sharedImages = useMemo(
    () =>
      messages.filter(
        (m) =>
          !m.isRecalled &&
          m.attachmentUrl &&
          (m.messageType === 'IMAGE' || m.messageType === 'GIF') &&
          !isTransparentSticker(m.attachmentUrl, m.messageType)
      ),
    [messages]
  );

  const sharedFiles = useMemo(
    () =>
      messages.filter(
        (m) => !m.isRecalled && m.attachmentUrl && m.messageType === 'FILE'
      ),
    [messages]
  );

  // Tự động gợi ý sticker dựa trên nội dung đang nhập
  const suggestedStickers = useMemo(() => suggestStickersForText(text, 8), [text]);

  // Tìm kiếm sticker trực tuyến qua Giphy API khi người dùng nhập từ khóa trong Modal (debounce 300ms)
  useEffect(() => {
    const q = stickerSearch.trim();
    if (!stickerModal || q.length < 2) {
      setRemoteStickers([]);
      setLoadingRemoteStickers(false);
      return;
    }
    let cancelled = false;
    setLoadingRemoteStickers(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.giphy.com/v1/stickers/search?api_key=sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh&q=${encodeURIComponent(
            q
          )}&limit=16&rating=g`
        );
        const json = await res.json();
        if (!cancelled && Array.isArray(json?.data)) {
          const items: StickerItem[] = json.data
            .map((g: any) => ({
              id: `giphy-${g.id}`,
              title: g.title || 'Sticker',
              url: g.images?.fixed_height?.url || g.images?.downsized?.url || '',
              kind: 'STICKER' as const,
              category: 'trending' as const,
              tags: [q],
            }))
            .filter((x: StickerItem) => Boolean(x.url));
          setRemoteStickers(items);
        }
      } catch {
        if (!cancelled) setRemoteStickers([]);
      } finally {
        if (!cancelled) setLoadingRemoteStickers(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [stickerSearch, stickerModal]);

  // Lọc danh sách sticker/GIF hiển thị trong Modal theo từ khóa hoặc danh mục
  const filteredStickers = useMemo(() => {
    const q = stickerSearch.trim().toLowerCase();
    if (q) {
      const local = ALL_STICKERS.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
      );
      return [...local, ...remoteStickers];
    }
    if (stickerCategory === 'trending') {
      return ALL_STICKERS.filter((s) => s.category === 'trending' || s.kind === 'GIF').slice(0, 20);
    }
    return ALL_STICKERS.filter((s) => s.category === stickerCategory);
  }, [stickerSearch, stickerCategory, remoteStickers]);

  const isMineMessage = (senderId: number, senderName?: string) =>
    Boolean(currentUser?.userId && Number(senderId) === Number(currentUser.userId)) ||
    senderName === 'Bạn';

  const handleSendText = () => {
    if (!text.trim() || sendMutation.isPending) return;
    sendMutation.mutate(text.trim());
  };

  // Chọn ảnh từ thư viện, tải lên server rồi gửi tin nhắn dạng IMAGE
  const handlePickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast.warning('Cần quyền truy cập', 'Vui lòng cấp quyền thư viện ảnh để gửi hình ảnh.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploading(true);
      const uploaded = await contentMediaApi.uploadMedia(
        {
          uri: asset.uri,
          name: asset.fileName || `chat-img-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        },
        'chat',
        conversationId
      );
      await sendMutation.mutateAsync({
        body: '[Hình ảnh]',
        messageType: 'IMAGE',
        attachmentUrl: uploaded.publicUrl,
      });
    } catch (err) {
      toast.error('Không thể gửi hình ảnh', extractApiError(err));
    } finally {
      setUploading(false);
    }
  };

  // Chọn tệp tài liệu, tải lên server rồi gửi tin nhắn dạng FILE
  const handlePickFile = async () => {
    setMoreSheetVisible(false);
    try {
      const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const doc = res.assets[0];
      setUploading(true);
      const uploaded = await contentMediaApi.uploadMedia(
        {
          uri: doc.uri,
          name: doc.name || `file-${Date.now()}`,
          type: doc.mimeType || 'application/octet-stream',
        },
        'chat',
        conversationId
      );
      await sendMutation.mutateAsync({
        body: doc.name || 'Tệp đính kèm',
        messageType: 'FILE',
        attachmentUrl: uploaded.publicUrl,
      });
    } catch (err) {
      toast.error('Không thể gửi tệp', extractApiError(err));
    } finally {
      setUploading(false);
    }
  };

  // Gửi sticker hoặc GIF đã chọn
  const handleSendSticker = (item: StickerItem) => {
    setStickerModal(false);
    // Dùng messageType 'GIF' để tương thích với ràng buộc DB của Go Communication Service
    sendMutation.mutate({
      body: item.kind === 'STICKER' ? `[Sticker] ${item.title}` : `[GIF] ${item.title}`,
      messageType: 'GIF',
      attachmentUrl: item.url,
    });
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const distanceFromBottom = contentSize.height - (layoutMeasurement.height + contentOffset.y);
    setShowScrollDown(distanceFromBottom > 180);
  };

  const openPartnerWall = () => {
    if (!participantId) return;
    navigation.navigate('UserWall', { userId: participantId });
  };

  const myBubbleBg = isDark ? '#334155' : colors.primary;
  const otherBubbleBg = isDark ? '#1E293B' : colors.surface;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: isDark ? '#0F172A' : colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      {/* Thanh tiêu đề cuộc trò chuyện */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            backgroundColor: isDark ? '#111827' : colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerBackBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerProfile}
          activeOpacity={0.75}
          onPress={openPartnerWall}
          disabled={!participantId}
        >
          {partnerAvatar ? (
            <Image source={{ uri: partnerAvatar }} style={styles.headerAvatar} />
          ) : (
            <View style={[styles.headerAvatarFallback, { backgroundColor: colors.primary }]}>
              <Text style={styles.headerAvatarText}>{getInitials(partnerName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerName, { color: colors.text }]} numberOfLines={1}>
              {partnerName}
            </Text>
            {partnerCode ? (
              <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
                {partnerCode}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setMoreSheetVisible(true)}
          style={styles.headerMenuBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="list" size={21} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Danh sách tin nhắn */}
      <View style={{ flex: 1, position: 'relative' }}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.messageId}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={100}
          onContentSizeChange={() => {
            if (!showScrollDown) {
              listRef.current?.scrollToEnd({ animated: false });
            }
          }}
          ListEmptyComponent={
            !messagesQuery.isLoading ? (
              <EmptyState
                icon="message-square"
                title="Chưa có tin nhắn"
                description={`Gửi lời chào, sticker, hình ảnh hoặc tệp đến ${partnerName}.`}
              />
            ) : (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
            )
          }
          renderItem={({ item, index }) => {
            const isMine = isMineMessage(item.senderId, item.senderName);
            const prev = index > 0 ? messages[index - 1] : null;
            const next = index < messages.length - 1 ? messages[index + 1] : null;

            const prevSameSender =
              prev !== null && isMineMessage(prev.senderId, prev.senderName) === isMine;
            const nextSameSender =
              next !== null && isMineMessage(next.senderId, next.senderName) === isMine;

            const isFirstInGroup = !prevSameSender;
            const isLastInGroup = !nextSameSender;

            const isSticker =
              !item.isRecalled &&
              Boolean(item.attachmentUrl) &&
              isTransparentSticker(item.attachmentUrl, item.messageType);

            const isMedia =
              !item.isRecalled &&
              Boolean(item.attachmentUrl) &&
              !isSticker &&
              (item.messageType === 'IMAGE' || item.messageType === 'GIF');

            const isFile =
              !item.isRecalled && Boolean(item.attachmentUrl) && item.messageType === 'FILE';

            return (
              <View
                style={[
                  styles.bubbleRow,
                  isMine ? styles.mineRow : styles.otherRow,
                  { marginTop: isFirstInGroup ? 12 : 3 },
                ]}
              >
                {/* Avatar đối phương hiển thị ở tin nhắn đầu tiên của mỗi nhóm */}
                {!isMine && (
                  <View style={styles.avatarSlot}>
                    {isFirstInGroup ? (
                      <TouchableOpacity onPress={openPartnerWall} activeOpacity={0.8}>
                        {partnerAvatar ? (
                          <Image source={{ uri: partnerAvatar }} style={styles.msgAvatar} />
                        ) : (
                          <View
                            style={[
                              styles.msgAvatarFallback,
                              { backgroundColor: colors.primary },
                            ]}
                          >
                            <Text style={styles.msgAvatarText}>{getInitials(partnerName)}</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.9}
                  onLongPress={() => {
                    if (isMine && !item.isRecalled) {
                      Alert.alert('Thu hồi tin nhắn', 'Bạn muốn thu hồi tin nhắn này?', [
                        { text: 'Hủy', style: 'cancel' },
                        {
                          text: 'Thu hồi',
                          style: 'destructive',
                          onPress: () => recallMutation.mutate(item.messageId),
                        },
                      ]);
                    }
                  }}
                  style={isSticker ? styles.stickerContainer : undefined}
                >
                  {isSticker && item.attachmentUrl ? (
                    <View style={isMine ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' }}>
                      <Image
                        source={{ uri: item.attachmentUrl }}
                        style={styles.stickerImg}
                        resizeMode="contain"
                      />
                      {isLastInGroup && (
                        <Text style={[styles.stickerTime, { color: colors.textMuted }]}>
                          {formatClockTime(item.createdAt)}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.bubble,
                        isMine
                          ? { backgroundColor: myBubbleBg }
                          : {
                              backgroundColor: otherBubbleBg,
                              borderColor: isDark ? 'rgba(255,255,255,0.06)' : colors.border,
                              borderWidth: 1,
                            },
                        isMedia && { padding: 4 },
                      ]}
                    >
                      {isMedia && item.attachmentUrl ? (
                        <TouchableOpacity onPress={() => setLightboxUrl(item.attachmentUrl!)}>
                          <Image
                            source={{ uri: item.attachmentUrl }}
                            style={styles.chatImage}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ) : isFile && item.attachmentUrl ? (
                        <TouchableOpacity
                          style={styles.fileCard}
                          onPress={() => Linking.openURL(item.attachmentUrl!)}
                        >
                          <Feather
                            name="file-text"
                            size={18}
                            color={isMine ? '#FFFFFF' : colors.primary}
                          />
                          <Text
                            style={[
                              styles.fileName,
                              { color: isMine ? '#FFFFFF' : colors.text },
                            ]}
                            numberOfLines={2}
                          >
                            {item.content || 'Tệp đính kèm'}
                          </Text>
                          <Feather
                            name="external-link"
                            size={14}
                            color={isMine ? 'rgba(255,255,255,0.85)' : colors.primary}
                          />
                        </TouchableOpacity>
                      ) : (
                        <Text
                          style={[
                            styles.msgText,
                            { color: isMine ? '#FFFFFF' : colors.text },
                            item.isRecalled && { fontStyle: 'italic', opacity: 0.7 },
                          ]}
                        >
                          {item.content}
                        </Text>
                      )}

                      {isLastInGroup && (
                        <Text
                          style={[
                            styles.timeText,
                            {
                              color: isMine ? 'rgba(255,255,255,0.68)' : colors.textMuted,
                              textAlign: isMine ? 'left' : 'left',
                            },
                          ]}
                        >
                          {formatClockTime(item.createdAt)}
                        </Text>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            );
          }}
        />

        {/* Nút cuộn nhanh xuống tin nhắn mới nhất */}
        {showScrollDown && (
          <TouchableOpacity
            onPress={() => listRef.current?.scrollToEnd({ animated: true })}
            style={[
              styles.scrollDownBtn,
              {
                backgroundColor: isDark ? '#1F2937' : colors.surface,
                borderColor: colors.border,
              },
            ]}
            activeOpacity={0.85}
          >
            <Feather name="chevrons-down" size={20} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      {/* Thanh gợi ý sticker tự động khi đang nhập */}
      {suggestedStickers.length > 0 && (
        <View
          style={[
            styles.suggestBar,
            {
              backgroundColor: isDark ? '#111827' : colors.surface,
              borderTopColor: colors.border,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.suggestContent}
          >
            {suggestedStickers.map((st) => (
              <TouchableOpacity
                key={st.id}
                onPress={() => handleSendSticker(st)}
                style={[
                  styles.suggestItem,
                  { backgroundColor: isDark ? '#1E293B' : colors.surfaceSubtle },
                ]}
                activeOpacity={0.75}
              >
                <Image
                  source={{ uri: st.url }}
                  style={styles.suggestImg}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Thanh soạn tin nhắn: Sticker, nhập văn bản, tùy chọn mở rộng và gửi ảnh/tin */}
      <View
        style={[
          styles.composerWrap,
          {
            backgroundColor: isDark ? '#111827' : colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <View style={styles.composerRow}>
          {/* Nút mở bảng chọn Sticker / GIF */}
          <TouchableOpacity
            onPress={() => setStickerModal(true)}
            disabled={uploading}
            style={styles.composerIconBtn}
          >
            <Feather
              name="smile"
              size={24}
              color={stickerModal ? colors.primary : colors.textSecondary}
            />
          </TouchableOpacity>

          {/* Ô nhập nội dung tin nhắn */}
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder={uploading ? 'Đang tải tệp lên...' : 'Tin nhắn'}
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            editable={!uploading}
            multiline
          />

          {/* Nút tùy chọn mở rộng (tệp, kho media, chặn, xóa hội thoại) */}
          <TouchableOpacity
            onPress={() => setMoreSheetVisible(true)}
            disabled={uploading}
            style={styles.composerIconBtn}
          >
            <Feather name="more-horizontal" size={23} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Hiển thị nút gửi khi có nội dung, ngược lại hiển thị nút chọn ảnh */}
          {text.trim().length > 0 ? (
            <TouchableOpacity
              onPress={handleSendText}
              disabled={sendMutation.isPending || uploading}
              style={[styles.sendBtn, { backgroundColor: colors.primary }]}
            >
              {uploading || sendMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Feather name="send" size={16} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handlePickImage}
              disabled={uploading}
              style={styles.composerIconBtn}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="image" size={23} color={colors.textSecondary} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Modal chọn Sticker & GIF */}
      <Modal
        visible={stickerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setStickerModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 14),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Sticker & GIF</Text>
              <TouchableOpacity onPress={() => setStickerModal(false)}>
                <Feather name="x" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Thanh tìm kiếm sticker/GIF */}
            <View
              style={[
                styles.searchRow,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Feather name="search" size={15} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Tìm sticker, GIF (haha, cảm ơn, mèo, code, ngủ...)"
                placeholderTextColor={colors.textMuted}
                value={stickerSearch}
                onChangeText={setStickerSearch}
              />
              {stickerSearch.length > 0 && (
                <TouchableOpacity onPress={() => setStickerSearch('')}>
                  <Feather name="x" size={15} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Các tab danh mục sticker */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, marginBottom: 10 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {STICKER_CATEGORIES.map((cat) => {
                const active = stickerCategory === cat.id && !stickerSearch.trim();
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => {
                      setStickerSearch('');
                      setStickerCategory(cat.id);
                    }}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Lưới hiển thị Sticker & GIF */}
            <ScrollView contentContainerStyle={styles.stickerGrid}>
              {loadingRemoteStickers && filteredStickers.length === 0 ? (
                <ActivityIndicator color={colors.primary} style={{ width: '100%', marginVertical: 28 }} />
              ) : filteredStickers.length === 0 ? (
                <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                  Không tìm thấy sticker phù hợp.
                </Text>
              ) : (
                filteredStickers.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      item.kind === 'STICKER' ? styles.stickerCell : styles.gifCell,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                    onPress={() => handleSendSticker(item)}
                    activeOpacity={0.75}
                  >
                    <Image
                      source={{ uri: item.url }}
                      style={item.kind === 'STICKER' ? styles.stickerThumb : styles.gifThumb}
                      resizeMode={item.kind === 'STICKER' ? 'contain' : 'cover'}
                    />
                    <Text
                      style={[styles.stickerLabel, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal tùy chọn mở rộng (gửi tệp, kho media, xem trang cá nhân, chặn, xóa) */}
      <Modal
        visible={moreSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMoreSheetVisible(false)}
      >
        <TouchableOpacity
          style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}
          activeOpacity={1}
          onPress={() => setMoreSheetVisible(false)}
        >
          <View
            style={[
              styles.moreSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.text, marginBottom: 12 }]}>
              Tiện ích & tùy chỉnh
            </Text>

            <TouchableOpacity style={styles.optRow} onPress={handlePickFile}>
              <View style={[styles.optIconWrap, { backgroundColor: colors.primaryLight }]}>
                <Feather name="paperclip" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.optText, { color: colors.text }]}>Gửi tệp tài liệu</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optRow}
              onPress={() => {
                setMoreSheetVisible(false);
                setMediaModal(true);
              }}
            >
              <View style={[styles.optIconWrap, { backgroundColor: colors.primaryLight }]}>
                <Feather name="folder" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.optText, { color: colors.text }]}>
                Kho ảnh & tệp đã chia sẻ ({sharedImages.length + sharedFiles.length})
              </Text>
            </TouchableOpacity>

            {participantId ? (
              <TouchableOpacity
                style={styles.optRow}
                onPress={() => {
                  setMoreSheetVisible(false);
                  openPartnerWall();
                }}
              >
                <View style={[styles.optIconWrap, { backgroundColor: colors.surfaceSubtle }]}>
                  <Feather name="user" size={18} color={colors.text} />
                </View>
                <Text style={[styles.optText, { color: colors.text }]}>
                  Xem trang cá nhân {partnerName}
                </Text>
              </TouchableOpacity>
            ) : null}

            {participantId ? (
              <TouchableOpacity
                style={styles.optRow}
                onPress={() =>
                  Alert.alert('Chặn người dùng', `Bạn muốn chặn tin nhắn từ ${partnerName}?`, [
                    { text: 'Hủy', style: 'cancel' },
                    { text: 'Chặn', style: 'destructive', onPress: () => blockMutation.mutate() },
                  ])
                }
              >
                <View style={[styles.optIconWrap, { backgroundColor: 'rgba(245,158,11,0.14)' }]}>
                  <Feather name="slash" size={18} color={colors.warning} />
                </View>
                <Text style={[styles.optText, { color: colors.text }]}>Chặn {partnerName}</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={styles.optRow}
              onPress={() =>
                Alert.alert('Xóa cuộc trò chuyện', 'Bạn chắc chắn muốn xóa hội thoại này?', [
                  { text: 'Hủy', style: 'cancel' },
                  {
                    text: 'Xóa',
                    style: 'destructive',
                    onPress: () => deleteConvMutation.mutate(),
                  },
                ])
              }
            >
              <View style={[styles.optIconWrap, { backgroundColor: 'rgba(239,68,68,0.14)' }]}>
                <Feather name="trash-2" size={18} color={colors.danger} />
              </View>
              <Text style={[styles.optText, { color: colors.danger }]}>Xóa cuộc trò chuyện</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal kho ảnh và tệp đã chia sẻ */}
      <Modal
        visible={mediaModal}
        transparent
        animationType="slide"
        onRequestClose={() => setMediaModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayTranslucent }]}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Kho ảnh & tệp đã chia sẻ</Text>
              <TouchableOpacity onPress={() => setMediaModal(false)}>
                <Feather name="x" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.mediaTabs}>
              <TouchableOpacity
                onPress={() => setMediaTab('images')}
                style={[
                  styles.mediaTabBtn,
                  { backgroundColor: mediaTab === 'images' ? colors.primary : colors.surfaceSubtle },
                ]}
              >
                <Text
                  style={{
                    color: mediaTab === 'images' ? '#FFFFFF' : colors.textSecondary,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  Ảnh & GIF ({sharedImages.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMediaTab('files')}
                style={[
                  styles.mediaTabBtn,
                  { backgroundColor: mediaTab === 'files' ? colors.primary : colors.surfaceSubtle },
                ]}
              >
                <Text
                  style={{
                    color: mediaTab === 'files' ? '#FFFFFF' : colors.textSecondary,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  Tệp tin ({sharedFiles.length})
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.stickerGrid}>
              {mediaTab === 'images' ? (
                sharedImages.length === 0 ? (
                  <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                    Chưa có hình ảnh hoặc GIF nào được chia sẻ.
                  </Text>
                ) : (
                  sharedImages.map((m) => (
                    <TouchableOpacity
                      key={m.messageId}
                      style={styles.gifCell}
                      onPress={() => {
                        setMediaModal(false);
                        setLightboxUrl(m.attachmentUrl!);
                      }}
                    >
                      <Image
                        source={{ uri: m.attachmentUrl! }}
                        style={styles.gifThumb}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  ))
                )
              ) : sharedFiles.length === 0 ? (
                <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                  Chưa có tệp tin nào được chia sẻ.
                </Text>
              ) : (
                sharedFiles.map((m) => (
                  <TouchableOpacity
                    key={m.messageId}
                    style={[styles.sharedFileRow, { borderBottomColor: colors.borderLight }]}
                    onPress={() => Linking.openURL(m.attachmentUrl!)}
                  >
                    <Feather name="file-text" size={18} color={colors.primary} />
                    <Text style={[styles.optText, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                      {m.content || 'Tệp đính kèm'}
                    </Text>
                    <Feather name="external-link" size={15} color={colors.primary} />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal xem ảnh toàn màn hình */}
      <Modal
        visible={Boolean(lightboxUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxUrl(null)}
      >
        <View style={styles.lightboxBg}>
          <View style={[styles.lightboxTop, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity
              onPress={() => lightboxUrl && Linking.openURL(lightboxUrl)}
              style={styles.lightboxBtn}
            >
              <Ionicons name="download-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLightboxUrl(null)} style={styles.lightboxBtn}>
              <Feather name="x" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          {lightboxUrl ? (
            <Image
              source={{ uri: lightboxUrl }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerBackBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  headerAvatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  headerMenuBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  bubbleRow: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'flex-start',
  },
  mineRow: { justifyContent: 'flex-end' },
  otherRow: { justifyContent: 'flex-start' },
  avatarSlot: {
    width: 34,
    marginRight: 6,
    alignItems: 'center',
  },
  msgAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  msgAvatarFallback: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgAvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 10,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
  stickerContainer: {
    maxWidth: '75%',
  },
  stickerImg: {
    width: 126,
    height: 126,
  },
  stickerTime: {
    fontSize: 10,
    marginTop: 2,
  },
  chatImage: { width: 220, height: 175, borderRadius: 13 },
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  fileName: { fontSize: FontSize.bodySm, fontWeight: '600', flexShrink: 1 },
  msgText: { fontSize: 15, lineHeight: 21 },
  timeText: { fontSize: 10, marginTop: 4 },
  scrollDownBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  suggestBar: {
    borderTopWidth: 1,
    paddingVertical: 8,
  },
  suggestContent: {
    paddingHorizontal: 12,
    gap: 8,
  },
  suggestItem: {
    width: 64,
    height: 64,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  suggestImg: {
    width: 52,
    height: 52,
  },
  composerWrap: {
    borderTopWidth: 1,
    paddingTop: 6,
    paddingHorizontal: 10,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  composerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 38,
    maxHeight: 110,
    fontSize: 16,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  sheetCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: Spacing.lg,
    maxHeight: '72%',
  },
  moreSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: FontSize.titleSm, fontWeight: '700' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: FontSize.bodySm },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 20,
  },
  stickerCell: {
    width: '23%',
    borderRadius: 12,
    padding: 6,
    alignItems: 'center',
  },
  stickerThumb: {
    width: 58,
    height: 58,
  },
  gifCell: {
    width: '48%',
    borderRadius: 12,
    padding: 4,
    overflow: 'hidden',
  },
  gifThumb: {
    width: '100%',
    height: 105,
    borderRadius: 10,
  },
  stickerLabel: {
    fontSize: 10,
    marginTop: 4,
    fontWeight: '600',
    textAlign: 'center',
  },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  optIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optText: { fontSize: FontSize.body, fontWeight: '600' },
  mediaTabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  mediaTabBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  emptyHint: {
    width: '100%',
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: FontSize.bodySm,
  },
  sharedFileRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  lightboxBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    gap: 12,
    zIndex: 10,
  },
  lightboxBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImg: { width: '94%', height: '78%' },
});
