import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { EmptyState } from '../../components/common/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { directMessageApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime } from '../../utils/formatters';

type RouteP = RouteProp<RootStackParamList, 'ChatDetail'>;

export const ChatDetailScreen: React.FC = () => {
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { currentUser } = useAuth();
  const { conversationId, participantName } = route.params;

  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  const messagesQuery = useQuery({
    queryKey: ['messages', conversationId],
    queryFn: () => directMessageApi.getMessages(conversationId),
    refetchInterval: 8000,
  });

  const sendMutation = useMutation({
    mutationFn: (body: string) => directMessageApi.sendMessage(conversationId, body),
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err) => Alert.alert('Không thể gửi tin nhắn', extractApiError(err)),
  });

  const recallMutation = useMutation({
    mutationFn: (msgId: string) => directMessageApi.deleteMessage(conversationId, msgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
    },
  });

  const messages = messagesQuery.data || [];

  const handleSend = () => {
    if (!text.trim() || sendMutation.isPending) return;
    sendMutation.mutate(text.trim());
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar title={participantName} showBack showSearch={false} showNotifications={false} />

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.messageId}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          !messagesQuery.isLoading ? (
            <EmptyState
              icon="message-square"
              title="Chưa có tin nhắn"
              description={`Gửi lời chào đến ${participantName} ngay bây giờ.`}
            />
          ) : undefined
        }
        renderItem={({ item }) => {
          const isMine =
            Boolean(currentUser?.userId && Number(item.senderId) === Number(currentUser.userId)) ||
            item.senderName === 'Bạn';

          return (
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
              style={[styles.bubbleRow, isMine ? styles.mineRow : styles.otherRow]}
            >
              <View
                style={[
                  styles.bubble,
                  isMine
                    ? { backgroundColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                ]}
              >
                <Text
                  style={[
                    styles.msgText,
                    { color: isMine ? '#FFFFFF' : colors.text },
                    item.isRecalled && { fontStyle: 'italic', opacity: 0.7 },
                  ]}
                >
                  {item.content}
                </Text>
                <Text
                  style={[
                    styles.timeText,
                    { color: isMine ? 'rgba(255,255,255,0.75)' : colors.textMuted },
                  ]}
                >
                  {formatRelativeTime(item.createdAt)}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <View
        style={[
          styles.composer,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.text },
          ]}
          placeholder="Nhập tin nhắn..."
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          multiline
        />
        <TouchableOpacity
          onPress={handleSend}
          disabled={!text.trim() || sendMutation.isPending}
          style={[
            styles.sendBtn,
            {
              backgroundColor:
                text.trim() && !sendMutation.isPending ? colors.primary : colors.border,
            },
          ]}
        >
          <Feather name="send" size={17} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: Spacing.lg, paddingBottom: 20, gap: 10 },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  mineRow: { justifyContent: 'flex-end' },
  otherRow: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  msgText: { fontSize: FontSize.body, lineHeight: 20 },
  timeText: { fontSize: 10, marginTop: 4, textAlign: 'right' },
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
