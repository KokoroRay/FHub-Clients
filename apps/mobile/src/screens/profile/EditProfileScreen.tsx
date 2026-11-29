import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { profileApi } from '../../services/api/studentApi';
import { contentMediaApi } from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, getInitials } from '../../utils/formatters';

// Màn hình chỉnh sửa thông tin hồ sơ cá nhân (ảnh bìa, ảnh đại diện, tên hiển thị, giới thiệu)
export const EditProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const toast = useToast();
  const { currentUser, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(currentUser?.fullName || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(currentUser?.coverUrl || '');
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);

  // Chọn ảnh từ thư viện, cắt theo tỷ lệ phù hợp và tải lên server
  const pickImage = async (kind: 'avatar' | 'cover') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast.warning('Cần quyền thư viện ảnh', 'Vui lòng cấp quyền truy cập ảnh.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: kind === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploading(kind);
      const uploaded = await contentMediaApi.uploadMedia(
        {
          uri: asset.uri,
          name: asset.fileName || `${kind}-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        },
        kind,
        String(currentUser?.userId || '')
      );
      if (kind === 'avatar') setAvatarUrl(uploaded.publicUrl);
      else setCoverUrl(uploaded.publicUrl);
      toast.info('Đã tải ảnh lên', 'Nhấn "Lưu thay đổi" để áp dụng lên hồ sơ.');
    } catch (err) {
      toast.error('Lỗi tải ảnh', extractApiError(err));
    } finally {
      setUploading(null);
    }
  };

  // Gửi thông tin cập nhật hồ sơ lên API và làm mới dữ liệu cache
  const saveMutation = useMutation({
    mutationFn: () =>
      profileApi.updatePersonalInfo({
        displayName: displayName.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl || undefined,
        coverUrl: coverUrl || undefined,
        links: currentUser?.links || [],
      }),
    onSuccess: async () => {
      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['wall-profile'] });
      toast.success('Đã lưu hồ sơ', 'Thông tin cá nhân của bạn đã được cập nhật.');
      navigation.goBack();
    },
    onError: (err) => toast.error('Không thể cập nhật hồ sơ', extractApiError(err)),
  });

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <HeaderBar title="Chỉnh sửa hồ sơ" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Khu vực chọn ảnh bìa */}
        <Text style={[styles.label, { color: colors.text }]}>Ảnh bìa</Text>
        <TouchableOpacity
          onPress={() => pickImage('cover')}
          disabled={Boolean(uploading)}
          style={[styles.coverBox, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          {coverUrl ? (
            <Image source={{ uri: coverUrl }} style={styles.coverImg} resizeMode="cover" />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Feather name="image" size={22} color={colors.primary} />
              <Text style={[styles.placeholderText, { color: colors.textSecondary }]}>
                Chọn ảnh bìa trang cá nhân
              </Text>
            </View>
          )}
          <View style={styles.camOverlay}>
            {uploading === 'cover' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Feather name="camera" size={14} color="#FFFFFF" />
            )}
          </View>
        </TouchableOpacity>

        {/* Khu vực chọn ảnh đại diện */}
        <Text style={[styles.label, { color: colors.text }]}>Ảnh đại diện</Text>
        <View style={styles.avatarRow}>
          <TouchableOpacity
            onPress={() => pickImage('avatar')}
            disabled={Boolean(uploading)}
            style={[styles.avatarCircle, { backgroundColor: colors.primary }]}
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarInit}>{getInitials(displayName)}</Text>
            )}
          </TouchableOpacity>
          <Button
            title={uploading === 'avatar' ? 'Đang tải...' : 'Đổi ảnh đại diện'}
            variant="outline"
            size="sm"
            loading={uploading === 'avatar'}
            icon={<Feather name="camera" size={14} color={colors.text} />}
            onPress={() => pickImage('avatar')}
          />
        </View>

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
              toast.warning('Thiếu thông tin', 'Tên hiển thị không được để trống.');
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
  content: { padding: Spacing.lg, paddingBottom: 36 },
  label: { fontSize: FontSize.bodySm, fontWeight: '600', marginBottom: 6 },
  coverBox: {
    height: 135,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    position: 'relative',
  },
  coverImg: { width: '100%', height: '100%' },
  coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  placeholderText: { fontSize: FontSize.bodySm, fontWeight: '600' },
  camOverlay: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: Spacing.lg },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 68, height: 68 },
  avatarInit: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
});
