import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { profileApi } from '../../services/api/studentApi';
import { Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

export const EditProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { currentUser, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(currentUser?.fullName || '');
  const [bio, setBio] = useState(currentUser?.bio || '');

  const saveMutation = useMutation({
    mutationFn: () =>
      profileApi.updatePersonalInfo({
        displayName: displayName.trim(),
        bio: bio.trim(),
        avatarUrl: currentUser?.avatarUrl,
      }),
    onSuccess: async () => {
      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      Alert.alert('Thành công', 'Đã cập nhật thông tin hồ sơ của bạn.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể cập nhật', extractApiError(err)),
  });

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar title="Chỉnh sửa hồ sơ" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input
          label="Tên hiển thị *"
          placeholder="Nguyễn Minh Tâm"
          value={displayName}
          onChangeText={setDisplayName}
        />
        <Input
          label="Giới thiệu bản thân (Bio)"
          placeholder="Chia sẻ chuyên ngành, định hướng hoặc kỹ năng của bạn..."
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          style={{ minHeight: 110 }}
          value={bio}
          onChangeText={setBio}
        />
        <Button
          title="Lưu thay đổi"
          onPress={() => {
            if (!displayName.trim()) {
              Alert.alert('Thiếu thông tin', 'Tên hiển thị không được để trống.');
              return;
            }
            saveMutation.mutate();
          }}
          loading={saveMutation.isPending}
          size="lg"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg },
});
