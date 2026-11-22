import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { studyMaterialApi } from '../../services/api/contentApi';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError, formatFileSize } from '../../utils/formatters';

export const AddMaterialScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  const [mode, setMode] = useState<'FILE' | 'LINK'>('FILE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [pickedFile, setPickedFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
  } | null>(null);

  const coursesQuery = useQuery({
    queryKey: ['mat-course-picker', courseSearch],
    queryFn: () =>
      taxonomyApi.getCourses({ search: courseSearch.trim() || undefined, pageSize: 12 }),
  });

  const handlePickDoc = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const f = res.assets[0];
    setPickedFile({
      uri: f.uri,
      name: f.name,
      mimeType: f.mimeType || 'application/octet-stream',
      size: f.size,
    });
    if (!title.trim()) {
      setTitle(f.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (mode === 'LINK') {
        if (!externalUrl.trim()) throw new Error('Vui lòng nhập đường dẫn tài liệu.');
        return studyMaterialApi.addExternalLink({
          courseId: selectedCourseId,
          title: title.trim(),
          externalUrl: externalUrl.trim(),
          description: description.trim() || undefined,
        });
      }
      if (!pickedFile) throw new Error('Vui lòng chọn tệp tài liệu để tải lên.');
      const fd = new FormData();
      fd.append('Title', title.trim());
      if (description.trim()) fd.append('Description', description.trim());
      if (selectedCourseId) fd.append('CourseId', String(selectedCourseId));
      fd.append('Files', {
        uri: pickedFile.uri,
        name: pickedFile.name,
        type: pickedFile.mimeType,
      } as any);
      return studyMaterialApi.uploadFile(fd);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources-materials'] });
      Alert.alert('Đã đăng tài liệu', 'Tài liệu học tập của bạn đã được chia sẻ trên FHub.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể đăng tài liệu', extractApiError(err)),
  });

  const handleSubmit = () => {
    if (title.trim().length < 3) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề tài liệu cần tối thiểu 3 ký tự.');
      return;
    }
    submitMutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <HeaderBar title="Đăng tài liệu học tập" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Dual Mode Switcher matching Web FE */}
        <View style={styles.modeRow}>
          <TouchableOpacity
            onPress={() => setMode('FILE')}
            style={[
              styles.modeBtn,
              {
                backgroundColor: mode === 'FILE' ? colors.primary : colors.surface,
                borderColor: mode === 'FILE' ? colors.primary : colors.border,
              },
            ]}
          >
            <Feather name="upload" size={15} color={mode === 'FILE' ? '#FFFFFF' : colors.textSecondary} />
            <Text style={[styles.modeText, { color: mode === 'FILE' ? '#FFFFFF' : colors.textSecondary }]}>
              Tải tệp lên
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode('LINK')}
            style={[
              styles.modeBtn,
              {
                backgroundColor: mode === 'LINK' ? colors.primary : colors.surface,
                borderColor: mode === 'LINK' ? colors.primary : colors.border,
              },
            ]}
          >
            <Feather name="link" size={15} color={mode === 'LINK' ? '#FFFFFF' : colors.textSecondary} />
            <Text style={[styles.modeText, { color: mode === 'LINK' ? '#FFFFFF' : colors.textSecondary }]}>
              Gắn liên kết ngoài
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'FILE' ? (
          <TouchableOpacity
            onPress={handlePickDoc}
            style={[
              styles.filePicker,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather name="file-plus" size={24} color={colors.primary} />
            <Text style={[styles.fileTitle, { color: colors.text }]}>
              {pickedFile ? pickedFile.name : 'Chọn tệp PDF, DOCX, PPTX, ZIP...'}
            </Text>
            {pickedFile?.size ? (
              <Text style={[styles.fileSub, { color: colors.textMuted }]}>
                {formatFileSize(pickedFile.size)}
              </Text>
            ) : null}
          </TouchableOpacity>
        ) : (
          <Input
            label="Đường dẫn tài liệu (Google Drive, GitHub, Notion...) *"
            placeholder="https://drive.google.com/..."
            autoCapitalize="none"
            keyboardType="url"
            value={externalUrl}
            onChangeText={setExternalUrl}
          />
        )}

        <Input
          label="Tiêu đề tài liệu *"
          placeholder="Ví dụ: Bộ đề ôn thi FE PRN231 có lời giải"
          value={title}
          onChangeText={setTitle}
        />

        <Input
          label="Gắn môn học (không bắt buộc)"
          placeholder="Tìm mã môn: PRN231, DBI202..."
          value={courseSearch}
          onChangeText={setCourseSearch}
          containerStyle={{ marginBottom: 8 }}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(coursesQuery.data?.items || []).map((c) => {
            const active = selectedCourseId === c.courseId;
            return (
              <TouchableOpacity
                key={c.courseId}
                onPress={() => setSelectedCourseId(active ? null : c.courseId)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                  {c.code}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Input
          label="Mô tả chi tiết"
          placeholder="Nội dung tài liệu bao gồm những gì?"
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          style={{ minHeight: 88 }}
          value={description}
          onChangeText={setDescription}
        />

        <Button
          title={mode === 'FILE' ? 'Tải lên tài liệu' : 'Chia sẻ liên kết'}
          onPress={handleSubmit}
          loading={submitMutation.isPending}
          size="lg"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 36 },
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.md },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  modeText: { fontSize: FontSize.bodySm, fontWeight: '700' },
  filePicker: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.md,
  },
  fileTitle: { fontSize: FontSize.body, fontWeight: '700', textAlign: 'center' },
  fileSub: { fontSize: FontSize.caption },
  chips: { gap: 8, paddingBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
});
