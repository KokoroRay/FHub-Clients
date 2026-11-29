import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Switch,
  StyleSheet,
  Alert,
} from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { Config } from '../../constants/config';
import { profileApi } from '../../services/api/studentApi';
import { FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Màn hình cài đặt giao diện (Dark Mode), tùy chỉnh bảng tin và quyền riêng tư đồng bộ với backend
export const SettingsScreen: React.FC = () => {
  const { colors, isDark, toggleTheme } = useTheme();

  const [preferMyMajor, setPreferMyMajor] = useState(true);
  const [preferMyCampus, setPreferMyCampus] = useState(true);
  const [showContributionHistory, setShowContributionHistory] = useState(true);
  const [showVoteHistory, setShowVoteHistory] = useState(true);

  const prefsQuery = useQuery({
    queryKey: ['my-preferences'],
    queryFn: profileApi.getMyPreferences,
  });

  // Đồng bộ State cài đặt từ dữ liệu máy chủ khi tải xong
  useEffect(() => {
    const data = prefsQuery.data;
    if (!data) return;
    if (data.showContributionHistory !== undefined) {
      setShowContributionHistory(Boolean(data.showContributionHistory));
    }
    if (data.showVoteHistory !== undefined) {
      setShowVoteHistory(Boolean(data.showVoteHistory));
    }
    if (data.feedPreferenceJson) {
      try {
        const parsed =
          typeof data.feedPreferenceJson === 'string'
            ? JSON.parse(data.feedPreferenceJson)
            : data.feedPreferenceJson;
        if (parsed?.preferMyMajor !== undefined) setPreferMyMajor(Boolean(parsed.preferMyMajor));
        if (parsed?.preferMyCampus !== undefined) setPreferMyCampus(Boolean(parsed.preferMyCampus));
      } catch {
        // Bỏ qua nếu chuỗi JSON tùy chọn bảng tin không hợp lệ
      }
    }
  }, [prefsQuery.data]);

  // Gửi đồng thời cấu hình bảng tin và quyền riêng tư lên API
  const saveMutation = useMutation({
    mutationFn: async () => {
      await Promise.all([
        profileApi.updateFeedPreferences({ preferMyMajor, preferMyCampus }),
        profileApi.updatePrivacySettings({
          profileVisibility: 'PUBLIC',
          showContributionHistory,
          showVoteHistory,
        }),
      ]);
    },
    onSuccess: () => {
      Alert.alert('Đã lưu cài đặt', 'Tùy chọn của bạn đã được đồng bộ với máy chủ FHub.');
    },
    onError: (err) => Alert.alert('Không thể lưu cài đặt', extractApiError(err)),
  });

  // Render một dòng tùy chọn dạng công tắc bật/tắt
  const renderToggle = (
    title: string,
    subtitle: string,
    value: boolean,
    onChange: (v: boolean) => void
  ) => (
    <View style={[styles.row, { borderBottomColor: colors.borderLight }]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: colors.textMuted }]}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.primaryLight }}
        thumbColor={value ? colors.primary : colors.textMuted}
      />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <HeaderBar title="Cài đặt & Quyền riêng tư" showBack showSearch={false} showNotifications={false} />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>GIAO DIỆN</Text>
        <Card style={styles.card}>
          {renderToggle(
            'Chế độ tối (Dark Mode)',
            'Sử dụng bảng màu #272727 đồng bộ với FHub Web',
            isDark,
            () => {
              toggleTheme();
            }
          )}
        </Card>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          TÙY CHỈNH BẢNG TIN (ĐỒNG BỘ BE)
        </Text>
        <Card style={styles.card}>
          {renderToggle(
            'Ưu tiên chuyên ngành của tôi',
            'Hiển thị nhiều nội dung liên quan đến ngành học của bạn',
            preferMyMajor,
            setPreferMyMajor
          )}
          {renderToggle(
            'Ưu tiên cơ sở đào tạo',
            'Gợi ý thảo luận và sự kiện tại campus của bạn',
            preferMyCampus,
            setPreferMyCampus
          )}
        </Card>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          QUYỀN RIÊNG TƯ (ĐỒNG BỘ BE)
        </Text>
        <Card style={styles.card}>
          {renderToggle(
            'Hiển thị lịch sử đóng góp',
            'Cho phép sinh viên khác xem bài viết & câu hỏi của bạn',
            showContributionHistory,
            setShowContributionHistory
          )}
          {renderToggle(
            'Hiển thị lịch sử bình chọn',
            'Công khai hoạt động upvote của bạn trên hồ sơ',
            showVoteHistory,
            setShowVoteHistory
          )}
        </Card>

        <Button
          title="Lưu cài đặt lên máy chủ"
          onPress={() => saveMutation.mutate()}
          loading={saveMutation.isPending}
          size="lg"
          style={{ marginTop: 4 }}
        />

        <Text style={[styles.serverFoot, { color: colors.textMuted }]}>
          Backend Server: {Config.gatewayUrl}
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 36 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 6,
  },
  card: { marginBottom: Spacing.lg, paddingVertical: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  rowTitle: { fontSize: FontSize.body, fontWeight: '600' },
  rowSub: { fontSize: FontSize.caption, marginTop: 2, lineHeight: 17 },
  serverFoot: {
    fontSize: FontSize.caption,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});
