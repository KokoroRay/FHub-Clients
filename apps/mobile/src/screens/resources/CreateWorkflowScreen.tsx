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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { useTheme } from '../../context/ThemeContext';
import { workflowApi } from '../../services/api/contentApi';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Màn hình tạo và chia sẻ quy trình học tập (Workflow) theo từng bước
export const CreateWorkflowScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  // State lưu thông tin Workflow, môn học gắn kèm và danh sách các bước
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [steps, setSteps] = useState([
    { title: '', content: '' },
    { title: '', content: '' },
  ]);

  // Truy vấn danh sách môn học theo từ khóa tìm kiếm
  const coursesQuery = useQuery({
    queryKey: ['wf-course-picker', courseSearch],
    queryFn: () =>
      taxonomyApi.getCourses({ search: courseSearch.trim() || undefined, pageSize: 12 }),
  });

  // Gọi API tạo Workflow với các bước đã nhập và làm mới cache liên quan
  const createMutation = useMutation({
    mutationFn: () =>
      workflowApi.createWorkflow({
        title: title.trim(),
        summary: summary.trim() || undefined,
        courseId: selectedCourseId,
        status: 'PUBLISHED',
        steps: steps
          .filter((s) => s.title.trim() || s.content.trim())
          .map((s, idx) => ({
            stepNumber: idx + 1,
            title: s.title.trim() || `Bước ${idx + 1}`,
            content: s.content.trim(),
          })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources-workflows'] });
      queryClient.invalidateQueries({ queryKey: ['feed-workflows'] });
      Alert.alert('Đã chia sẻ Workflow', 'Quy trình học tập của bạn đã được đăng lên FHub.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể tạo Workflow', extractApiError(err)),
  });

  // Kiểm tra tiêu đề và đảm bảo có ít nhất một bước hợp lệ trước khi xuất bản
  const handleSubmit = () => {
    if (title.trim().length < 5) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề Workflow cần tối thiểu 5 ký tự.');
      return;
    }
    const validSteps = steps.filter((s) => s.title.trim() && s.content.trim());
    if (validSteps.length === 0) {
      Alert.alert('Thiếu bước hướng dẫn', 'Vui lòng điền ít nhất 1 bước có đầy đủ tiêu đề và nội dung.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <HeaderBar title="Chia sẻ Workflow" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Thông tin chung của Workflow và bộ chọn môn học */}
        <Input
          label="Tiêu đề Workflow *"
          placeholder="Ví dụ: Quy trình Setup CI/CD Docker + GitHub Actions cho .NET"
          value={title}
          onChangeText={setTitle}
        />

        <Input
          label="Mô tả tổng quan"
          placeholder="Workflow này giúp giải quyết bài toán gì?"
          value={summary}
          onChangeText={setSummary}
          multiline
          numberOfLines={2}
          textAlignVertical="top"
          style={{ minHeight: 68 }}
        />

        <Input
          label="Gắn môn học (không bắt buộc)"
          placeholder="Tìm mã môn: PRN231, SWD392..."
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

        {/* Danh sách các bước thực hiện có thể thêm hoặc xóa */}
        <View style={styles.stepsHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Các bước thực hiện ({steps.length})
          </Text>
          <TouchableOpacity
            onPress={() => setSteps((prev) => [...prev, { title: '', content: '' }])}
            style={[styles.addStepBtn, { backgroundColor: colors.primaryLight }]}
          >
            <Feather name="plus" size={14} color={colors.primary} />
            <Text style={[styles.addStepText, { color: colors.primary }]}>Thêm bước</Text>
          </TouchableOpacity>
        </View>

        {steps.map((st, idx) => (
          <Card key={idx} style={{ marginBottom: 12 }}>
            <View style={styles.stepTop}>
              <Text style={[styles.stepLabel, { color: colors.primary }]}>Bước {idx + 1}</Text>
              {steps.length > 1 && (
                <TouchableOpacity
                  onPress={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Feather name="trash-2" size={15} color={colors.danger} />
                </TouchableOpacity>
              )}
            </View>
            <Input
              placeholder="Tiêu đề bước..."
              value={st.title}
              onChangeText={(txt) =>
                setSteps((prev) => prev.map((it, i) => (i === idx ? { ...it, title: txt } : it)))
              }
            />
            <Input
              placeholder="Hướng dẫn chi tiết hoặc lệnh thực thi..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={{ minHeight: 74 }}
              containerStyle={{ marginBottom: 0 }}
              value={st.content}
              onChangeText={(txt) =>
                setSteps((prev) => prev.map((it, i) => (i === idx ? { ...it, content: txt } : it)))
              }
            />
          </Card>
        ))}

        <Button
          title="Xuất bản Workflow"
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
  chips: { gap: 8, paddingBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
  stepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: FontSize.titleSm, fontWeight: '800' },
  addStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
  },
  addStepText: { fontSize: FontSize.caption, fontWeight: '700' },
  stepTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepLabel: { fontSize: FontSize.bodySm, fontWeight: '800' },
});
