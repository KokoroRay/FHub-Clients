import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { articleApi, contentMediaApi } from '../../services/api/contentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Màn hình soạn và xuất bản bài viết chia sẻ kiến thức mới
export const CreateArticleScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  // State lưu nội dung bài viết và trạng thái tải ảnh bìa
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);

  // Xin quyền thư viện ảnh, chọn ảnh bìa và tải lên máy chủ media
  const pickCover = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Cần quyền truy cập', 'Vui lòng cấp quyền thư viện ảnh để tải ảnh bìa.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploadingCover(true);
      const uploaded = await contentMediaApi.uploadMedia(
        {
          uri: asset.uri,
          name: asset.fileName || `article-cover-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        },
        'article'
      );
      setCoverImageUrl(uploaded.publicUrl);
    } catch (err) {
      Alert.alert('Không thể tải ảnh bìa', extractApiError(err));
    } finally {
      setUploadingCover(false);
    }
  };

  // Gọi API tạo bài viết và làm mới cache danh sách bài viết
  const createMutation = useMutation({
    mutationFn: () =>
      articleApi.createArticle({
        title: title.trim(),
        summary: summary.trim() || undefined,
        content: content.trim(),
        coverImageUrl: coverImageUrl || undefined,
        status: 'PUBLISHED',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources-articles'] });
      queryClient.invalidateQueries({ queryKey: ['feed-articles'] });
      Alert.alert('Đã đăng bài viết', 'Bài viết của bạn đã được xuất bản trên FHub.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể đăng bài viết', extractApiError(err)),
  });

  // Kiểm tra độ dài tối thiểu của tiêu đề và nội dung trước khi xuất bản
  const handleSubmit = () => {
    if (title.trim().length < 5) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề bài viết cần tối thiểu 5 ký tự.');
      return;
    }
    if (content.trim().length < 20) {
      Alert.alert('Thiếu thông tin', 'Nội dung bài viết cần tối thiểu 20 ký tự.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <HeaderBar title="Viết bài viết mới" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Khu vực chọn và xem trước ảnh bìa */}
        <TouchableOpacity
          onPress={pickCover}
          disabled={uploadingCover}
          style={[
            styles.coverPicker,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {coverImageUrl ? (
            <Image source={{ uri: coverImageUrl }} style={styles.coverPreview} resizeMode="cover" />
          ) : (
            <View style={styles.coverEmpty}>
              <Feather name="image" size={22} color={colors.primary} />
              <Text style={[styles.coverText, { color: colors.textSecondary }]}>
                {uploadingCover ? 'Đang tải ảnh bìa...' : 'Chọn ảnh bìa (không bắt buộc)'}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <Input
          label="Tiêu đề bài viết *"
          placeholder="Ví dụ: Kinh nghiệm đạt 9+ đồ án SWP391 tại FPTU"
          value={title}
          onChangeText={setTitle}
        />

        <Input
          label="Tóm tắt ngắn"
          placeholder="Mô tả ngắn gọn nội dung chính của bài viết..."
          value={summary}
          onChangeText={setSummary}
          multiline
          numberOfLines={2}
          textAlignVertical="top"
          style={{ minHeight: 68 }}
        />

        <Input
          label="Nội dung chi tiết *"
          placeholder="Viết nội dung bài viết chia sẻ kiến thức của bạn..."
          value={content}
          onChangeText={setContent}
          multiline
          numberOfLines={8}
          textAlignVertical="top"
          style={{ minHeight: 180 }}
        />

        <Button
          title="Xuất bản bài viết"
          onPress={handleSubmit}
          loading={createMutation.isPending}
          size="lg"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 36 },
  coverPicker: {
    height: 140,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
    marginBottom: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverPreview: { width: '100%', height: '100%' },
  coverEmpty: { alignItems: 'center', gap: 6 },
  coverText: { fontSize: FontSize.bodySm, fontWeight: '600' },
});
