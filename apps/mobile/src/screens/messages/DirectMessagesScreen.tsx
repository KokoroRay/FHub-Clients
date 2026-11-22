import React from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { CardSkeletonList } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { useTheme } from '../../context/ThemeContext';
import { directMessageApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatRelativeTime, getInitials } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const DirectMessagesScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors } = useTheme();

  const convQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: directMessageApi.getConversations,
  });

  const conversations = convQuery.data || [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Tin nhắn trực tiếp" showBack showSearch={false} showNotifications={false} />

      <FlatList
        data={conversations}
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
              description="Các cuộc hội thoại với sinh viên và mentor FHub sẽ hiển thị tại đây."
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
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {item.participantName}
                  </Text>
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
                    {item.lastMessage || 'Bắt đầu cuộc trò chuyện'}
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  name: { fontSize: FontSize.bodyLg, fontWeight: '700', flex: 1 },
  time: { fontSize: FontSize.caption },
  bottomLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  lastMsg: { fontSize: FontSize.bodySm, flex: 1 },
});
