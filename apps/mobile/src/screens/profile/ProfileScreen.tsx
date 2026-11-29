import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { badgeApi, followApi, profileApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { getInitials } from '../../utils/formatters';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// Màn hình hồ sơ cá nhân tổng quan: thống kê Karma/theo dõi, huy hiệu và menu tiện ích
export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors, isDark, toggleTheme } = useTheme();
  const { currentUser, logout, refreshProfile } = useAuth();

  const userId = currentUser?.userId;

  const profileQuery = useQuery({
    queryKey: ['my-profile', userId],
    queryFn: () => profileApi.getProfile(userId!),
    enabled: Boolean(userId),
  });

  const badgesQuery = useQuery({
    queryKey: ['my-badges', userId],
    queryFn: () => badgeApi.getMyBadges(),
    enabled: Boolean(userId),
  });

  const followStatsQuery = useQuery({
    queryKey: ['my-follow-stats', userId],
    queryFn: () => followApi.getFollowStats(userId!),
    enabled: Boolean(userId),
  });

  const profile = profileQuery.data;
  const displayName = profile?.displayName || profile?.fullName || currentUser?.fullName || 'Sinh viên FHub';
  const avatarUrl = profile?.avatarUrl || currentUser?.avatarUrl;
  const bio = profile?.bio || currentUser?.bio;
  const karma = profile?.karma ?? currentUser?.karma ?? 0;
  const studentCode = profile?.studentCode || currentUser?.studentId;
  const campus = profile?.campusCode || currentUser?.campus;
  const major = profile?.majorCode || currentUser?.majorCode;
  const badges = badgesQuery.data || [];
  const followStats = followStatsQuery.data;

  // Làm mới toàn bộ dữ liệu hồ sơ, huy hiệu và thống kê theo dõi
  const onRefresh = () => {
    refreshProfile();
    profileQuery.refetch();
    badgesQuery.refetch();
    followStatsQuery.refetch();
  };

  // Hiển thị hộp thoại xác nhận trước khi đăng xuất
  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất khỏi FHub?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const menuItems = [
    {
      label: 'Tin nhắn trực tiếp',
      sub: 'Trò chuyện với sinh viên & mentor',
      icon: 'message-circle' as const,
      color: colors.primary,
      onPress: () => navigation.navigate('DirectMessages'),
    },
    {
      label: 'Mục đã đánh dấu (Bookmarks)',
      sub: 'Câu hỏi, bài viết, tài liệu đã lưu',
      icon: 'bookmark' as const,
      color: colors.moduleArticles,
      onPress: () => navigation.navigate('Bookmarks'),
    },
    {
      label: 'Phiếu hỗ trợ (Support Tickets)',
      sub: 'Theo dõi và gửi yêu cầu hỗ trợ',
      icon: 'life-buoy' as const,
      color: colors.moduleHelpdesk,
      onPress: () => navigation.navigate('SupportTickets'),
    },
    {
      label: 'Thông báo',
      sub: 'Xem tất cả thông báo hệ thống',
      icon: 'bell' as const,
      color: colors.warning,
      onPress: () => navigation.navigate('Notifications'),
    },
    {
      label: 'Quy tắc điểm Karma',
      sub: 'Cách tích lũy điểm uy tín & huy hiệu FHub',
      icon: 'award' as const,
      color: colors.moduleReputation,
      onPress: () => navigation.navigate('ReputationRules'),
    },
    {
      label: 'Cài đặt & Quyền riêng tư',
      sub: 'Giao diện Sáng/Tối, tùy chỉnh bảng tin',
      icon: 'settings' as const,
      color: colors.textSecondary,
      onPress: () => navigation.navigate('Settings'),
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar
        title="Hồ sơ cá nhân"
        showSearch={false}
        showNotifications
        rightAction={
          <TouchableOpacity
            onPress={toggleTheme}
            style={[styles.themeBtn, { backgroundColor: colors.surfaceSubtle }]}
          >
            <Feather name={isDark ? 'sun' : 'moon'} size={17} color={colors.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Thẻ hồ sơ tóm tắt dẫn sang trang tường cá nhân (UserWall) */}
        <Card
          style={styles.heroCard}
          onPress={() => navigation.navigate('UserWall', { userId: currentUser?.userId })}
        >
          <View style={styles.heroRow}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
              <Text style={[styles.email, { color: colors.primary, fontWeight: '600' }]}>
                Xem trang cá nhân của bạn →
              </Text>
              <View style={styles.badgeRow}>
                {studentCode && <Badge label={studentCode} variant="primary" />}
                {campus && <Badge label={campus} variant="neutral" />}
                {major && <Badge label={major} variant="info" />}
              </View>
            </View>
            <Feather name="chevron-right" size={20} color={colors.textMuted} />
          </View>

          <View style={[styles.statsBar, { borderTopColor: colors.borderLight }]}>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.primary }]}>{karma}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Karma</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {followStats?.followers_count ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Người theo dõi</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {followStats?.following_count ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Đang theo dõi</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.text }]}>{badges.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Huy hiệu</Text>
            </View>
          </View>

          <Button
            title="Chỉnh sửa hồ sơ"
            variant="outline"
            size="sm"
            icon={<Feather name="edit-2" size={14} color={colors.text} />}
            onPress={() => navigation.navigate('EditProfile')}
            style={{ marginTop: 14 }}
          />
        </Card>

        {/* Danh sách huy hiệu đạt được từ hệ thống */}
        {badges.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Huy hiệu đạt được ({badges.length})
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesScroll}>
              {badges.map((ub) => (
                <Card key={ub.user_badge_id} style={styles.badgeCard}>
                  <Ionicons name="ribbon" size={22} color={colors.warning} />
                  <Text style={[styles.badgeName, { color: colors.text }]} numberOfLines={1}>
                    {ub.badge?.name || 'Huy hiệu'}
                  </Text>
                  <Text style={[styles.badgeTier, { color: colors.textMuted }]}>
                    {ub.badge?.tier || 'FHub'}
                  </Text>
                </Card>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Danh sách lối tắt tính năng */}
        <Card noPadding style={styles.menuCard}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              onPress={item.onPress}
              style={[
                styles.menuRow,
                idx < menuItems.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.borderLight,
                },
              ]}
            >
              <View style={[styles.menuIcon, { backgroundColor: colors.surfaceSubtle }]}>
                <Feather name={item.icon} size={17} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>{item.label}</Text>
                <Text style={[styles.menuSub, { color: colors.textMuted }]}>{item.sub}</Text>
              </View>
              <Feather name="chevron-right" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
        </Card>

        <Button
          title="Đăng xuất"
          variant="danger"
          onPress={handleLogout}
          icon={<Feather name="log-out" size={15} color="#FFFFFF" />}
          style={{ marginTop: Spacing.lg }}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  themeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: Spacing.lg, paddingBottom: 36 },
  heroCard: { marginBottom: Spacing.lg },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 62, height: 62, borderRadius: 31 },
  avatarFallback: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  name: { fontSize: FontSize.title, fontWeight: '800' },
  email: { fontSize: FontSize.caption, marginTop: 2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  bio: { fontSize: FontSize.bodySm, lineHeight: 20, marginTop: 12 },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  statBox: { alignItems: 'center' },
  statVal: { fontSize: FontSize.titleSm, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2 },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { fontSize: FontSize.titleSm, fontWeight: '700', marginBottom: 8 },
  badgesScroll: { gap: 10 },
  badgeCard: { width: 120, alignItems: 'center', padding: 12 },
  badgeName: { fontSize: FontSize.caption, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  badgeTier: { fontSize: 10, marginTop: 2 },
  menuCard: { overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: FontSize.body, fontWeight: '600' },
  menuSub: { fontSize: FontSize.caption, marginTop: 2 },
});
