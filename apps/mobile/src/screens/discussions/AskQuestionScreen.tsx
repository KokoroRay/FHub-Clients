import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { questionApi } from '../../services/api/contentApi';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

type RouteP = RouteProp<RootStackParamList, 'AskQuestion'>;

// Màn hình tạo và đăng câu hỏi thảo luận mới
export const AskQuestionScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  // State biểu mẫu câu hỏi, môn học đính kèm và chế độ ẩn danh
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [courseSearch, setCourseSearch] = useState(route.params?.courseCode || '');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(
    route.params?.courseId
  );
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Truy vấn danh sách môn học gợi ý để gắn vào câu hỏi
  const coursesQuery = useQuery({
    queryKey: ['courses-picker', courseSearch],
    queryFn: () =>
      taxonomyApi.getCourses({
        search: courseSearch.trim() || undefined,
        pageSize: 12,
      }),
  });

  // Gửi yêu cầu tạo câu hỏi mới và làm mới cache danh sách liên quan
  const createMutation = useMutation({
    mutationFn: () =>
      questionApi.createQuestion({
        title: title.trim(),
        body: body.trim(),
        courseId: selectedCourseId,
        isAnonymous,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      queryClient.invalidateQueries({ queryKey: ['feed-questions'] });
      if (selectedCourseId) {
        queryClient.invalidateQueries({ queryKey: ['course-questions', selectedCourseId] });
      }
      Alert.alert('Thành công', 'Câu hỏi của bạn đã được đăng lên cộng đồng FHub.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => {
      Alert.alert('Không thể đăng câu hỏi', extractApiError(err));
    },
  });

  // Kiểm tra độ dài tiêu đề, nội dung trước khi gửi câu hỏi
  const handleSubmit = () => {
    if (title.trim().length < 5) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề câu hỏi cần tối thiểu 5 ký tự.');
      return;
    }
    if (body.trim().length < 10) {
      Alert.alert('Thiếu thông tin', 'Nội dung chi tiết cần tối thiểu 10 ký tự.');
      return;
    }
    createMutation.mutate();
  };

  const courses = coursesQuery.data?.items || [];

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar title="Đặt câu hỏi mới" showBack showSearch={false} showNotifications={false} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input
          label="Tiêu đề câu hỏi *"
          placeholder="Ví dụ: Lỗi CORS khi gọi API ASP.NET Core từ React?"
          value={title}
          onChangeText={setTitle}
        />

        <Input
          label="Gắn môn học (tìm mã môn)"
          placeholder="Nhập mã môn: PRN231, SWP391..."
          value={courseSearch}
          onChangeText={setCourseSearch}
          containerStyle={{ marginBottom: 8 }}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.courseChips}
        >
          <TouchableOpacity
            onPress={() => setSelectedCourseId(undefined)}
            style={[
              styles.chip,
              {
                backgroundColor: !selectedCourseId ? colors.primary : colors.surface,
                borderColor: !selectedCourseId ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: !selectedCourseId ? '#FFFFFF' : colors.textSecondary }]}>
              Không gắn môn
            </Text>
          </TouchableOpacity>
          {courses.map((c) => {
            const active = selectedCourseId === c.courseId;
            return (
              <TouchableOpacity
                key={c.courseId}
                onPress={() => setSelectedCourseId(c.courseId)}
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
          label="Nội dung chi tiết *"
          placeholder="Mô tả rõ vấn đề bạn gặp phải, đoạn code hoặc lỗi cụ thể..."
          value={body}
          onChangeText={setBody}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          style={{ minHeight: 140 }}
        />

        <View
          style={[
            styles.anonRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.anonTitle, { color: colors.text }]}>Đăng ẩn danh</Text>
            <Text style={[styles.anonSub, { color: colors.textSecondary }]}>
              Ẩn tên hiển thị của bạn với sinh viên khác
            </Text>
          </View>
          <Switch
            value={isAnonymous}
            onValueChange={setIsAnonymous}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
            thumbColor={isAnonymous ? colors.primary : colors.textMuted}
          />
        </View>

        <Button
          title="Đăng câu hỏi"
          onPress={handleSubmit}
          loading={createMutation.isPending}
          size="lg"
          style={{ marginTop: Spacing.md }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 32 },
  courseChips: { gap: 8, paddingBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  anonTitle: { fontSize: FontSize.body, fontWeight: '600' },
  anonSub: { fontSize: FontSize.caption, marginTop: 2 },
});
