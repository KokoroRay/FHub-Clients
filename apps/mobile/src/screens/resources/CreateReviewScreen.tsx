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
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useTheme } from '../../context/ThemeContext';
import { courseReviewApi } from '../../services/api/contentApi';
import { taxonomyApi } from '../../services/api/taxonomyApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Kiểu tham số route cho màn hình tạo đánh giá môn học
type RouteP = RouteProp<RootStackParamList, 'CreateReview'>;

// Danh sách các học kỳ trong năm học
const SEMESTERS = ['SPRING', 'SUMMER', 'FALL'];

// Màn hình viết đánh giá môn học (điểm sao, độ khó, khối lượng, mẹo học và chế độ ẩn danh)
export const CreateReviewScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteP>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  // State lưu thông tin môn học, học kỳ, điểm đánh giá và nội dung nhận xét
  const [courseSearch, setCourseSearch] = useState(route.params?.courseCode || '');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(
    route.params?.courseId
  );
  const [semesterCode, setSemesterCode] = useState('FALL');
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [overallRating, setOverallRating] = useState(5);
  const [difficultyRating, setDifficultyRating] = useState(3);
  const [workloadRating, setWorkloadRating] = useState(3);
  const [hoursPerWeek, setHoursPerWeek] = useState('6');
  const [reviewContent, setReviewContent] = useState('');
  const [survivalTips, setSurvivalTips] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Truy vấn danh sách môn học phục vụ bộ chọn nhanh
  const coursesQuery = useQuery({
    queryKey: ['courses-review-picker', courseSearch],
    queryFn: () =>
      taxonomyApi.getCourses({ search: courseSearch.trim() || undefined, pageSize: 12 }),
  });

  // Gửi đánh giá môn học lên API và làm mới cache liên quan
  const createMutation = useMutation({
    mutationFn: () => {
      if (!selectedCourseId) throw new Error('Vui lòng chọn môn học cần đánh giá.');
      return courseReviewApi.createReview({
        courseId: selectedCourseId,
        semesterCode,
        academicYear: Number(academicYear) || new Date().getFullYear(),
        overallRating,
        difficultyRating,
        workloadRating,
        workloadHoursPerWeek: Number(hoursPerWeek) || undefined,
        reviewContent: reviewContent.trim() || undefined,
        survivalTips: survivalTips.trim() || undefined,
        isAnonymous,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources-reviews'] });
      if (selectedCourseId) {
        queryClient.invalidateQueries({ queryKey: ['course-reviews', selectedCourseId] });
      }
      Alert.alert('Đã gửi đánh giá', 'Cảm ơn bạn đã chia sẻ kinh nghiệm học môn này!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể gửi đánh giá', extractApiError(err)),
  });

  // Render một hàng chọn số sao từ 1 đến 5 cho từng tiêu chí đánh giá
  const renderRatingRow = (label: string, val: number, onChange: (n: number) => void) => (
    <View style={styles.ratingRow}>
      <Text style={[styles.ratingLabel, { color: colors.text }]}>{label}</Text>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => onChange(n)} style={{ padding: 4 }}>
            <Ionicons
              name={n <= val ? 'star' : 'star-outline'}
              size={24}
              color={n <= val ? colors.warning : colors.textMuted}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar title="Đánh giá môn học" showBack showSearch={false} showNotifications={false} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Tìm kiếm và chọn môn học */}
        <Input
          label="Chọn môn học *"
          placeholder="Tìm mã môn (PRN231, SWP391...)"
          value={courseSearch}
          onChangeText={setCourseSearch}
          containerStyle={{ marginBottom: 8 }}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {(coursesQuery.data?.items || []).map((c) => {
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

        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.text }]}>Học kỳ</Text>
            <View style={styles.semRow}>
              {SEMESTERS.map((s) => {
                const active = semesterCode === s;
                return (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setSemesterCode(s)}
                    style={[
                      styles.semBtn,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <View style={{ width: 95 }}>
            <Input
              label="Năm học"
              keyboardType="number-pad"
              value={academicYear}
              onChangeText={setAcademicYear}
            />
          </View>
        </View>

        <View style={[styles.ratingCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {renderRatingRow('Đánh giá tổng quan', overallRating, setOverallRating)}
          {renderRatingRow('Độ khó môn học', difficultyRating, setDifficultyRating)}
          {renderRatingRow('Khối lượng bài tập', workloadRating, setWorkloadRating)}
        </View>

        <Input
          label="Số giờ tự học / tuần"
          keyboardType="number-pad"
          value={hoursPerWeek}
          onChangeText={setHoursPerWeek}
        />

        <Input
          label="Nhận xét chi tiết *"
          placeholder="Chia sẻ trải nghiệm học tập, nội dung thi PE/FE, project..."
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          style={{ minHeight: 100 }}
          value={reviewContent}
          onChangeText={setReviewContent}
        />

        <Input
          label="Mẹo qua môn (Survival Tips)"
          placeholder="Lưu ý quan trọng để đạt điểm cao..."
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          style={{ minHeight: 80 }}
          value={survivalTips}
          onChangeText={setSurvivalTips}
        />

        <View style={[styles.anonRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Đánh giá ẩn danh</Text>
          <Switch
            value={isAnonymous}
            onValueChange={setIsAnonymous}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
            thumbColor={isAnonymous ? colors.primary : colors.textMuted}
          />
        </View>

        <Button
          title="Gửi đánh giá môn học"
          onPress={() => createMutation.mutate()}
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
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: BorderRadius.pill, borderWidth: 1 },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
  rowTwo: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  label: { fontSize: FontSize.bodySm, fontWeight: '600', marginBottom: 6 },
  semRow: { flexDirection: 'row', gap: 6 },
  semBtn: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: BorderRadius.sm, borderWidth: 1 },
  ratingCard: { borderRadius: BorderRadius.sm, borderWidth: 1, padding: Spacing.md, marginBottom: Spacing.md, gap: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ratingLabel: { fontSize: FontSize.bodySm, fontWeight: '600' },
  starsRow: { flexDirection: 'row', alignItems: 'center' },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.lg,
  },
});
