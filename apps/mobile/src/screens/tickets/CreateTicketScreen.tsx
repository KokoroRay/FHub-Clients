import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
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
import { studentSupportTicketApi } from '../../services/api/studentApi';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { extractApiError } from '../../utils/formatters';

// Danh mục phân loại phiếu hỗ trợ
const CATEGORIES = [
  { code: 'GENERAL', label: 'Hỗ trợ chung' },
  { code: 'ACCOUNT', label: 'Tài khoản' },
  { code: 'ACADEMIC', label: 'Học thuật' },
  { code: 'TECHNICAL', label: 'Kỹ thuật' },
];

// Danh sách mức độ ưu tiên của phiếu hỗ trợ
const PRIORITIES = [
  { code: 'LOW', label: 'Thấp' },
  { code: 'MEDIUM', label: 'Trung bình' },
  { code: 'HIGH', label: 'Cao' },
];

// Màn hình tạo phiếu yêu cầu hỗ trợ mới
export const CreateTicketScreen: React.FC = () => {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useTheme();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [priority, setPriority] = useState('MEDIUM');
  const [description, setDescription] = useState('');

  const createMutation = useMutation({
    mutationFn: () =>
      studentSupportTicketApi.createTicket({
        title: title.trim(),
        category,
        priority,
        description: description.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
      Alert.alert('Đã gửi phiếu hỗ trợ', 'Đội ngũ FHub đã tiếp nhận yêu cầu của bạn.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => Alert.alert('Không thể tạo phiếu', extractApiError(err)),
  });

  // Kiểm tra dữ liệu đầu vào trước khi gửi yêu cầu tạo phiếu
  const handleSubmit = () => {
    if (title.trim().length < 5) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề cần tối thiểu 5 ký tự.');
      return;
    }
    if (description.trim().length < 10) {
      Alert.alert('Thiếu thông tin', 'Mô tả chi tiết cần tối thiểu 10 ký tự.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar title="Tạo phiếu hỗ trợ" showBack showSearch={false} showNotifications={false} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input
          label="Tiêu đề yêu cầu *"
          placeholder="Tóm tắt ngắn gọn vấn đề của bạn"
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.text }]}>Danh mục</Text>
        <View style={styles.chipGrid}>
          {CATEGORIES.map((c) => {
            const active = category === c.code;
            return (
              <TouchableOpacity
                key={c.code}
                onPress={() => setCategory(c.code)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.label, { color: colors.text }]}>Mức độ ưu tiên</Text>
        <View style={styles.chipGrid}>
          {PRIORITIES.map((p) => {
            const active = priority === p.code;
            return (
              <TouchableOpacity
                key={p.code}
                onPress={() => setPriority(p.code)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Input
          label="Mô tả chi tiết *"
          placeholder="Mô tả rõ tình huống, bước tái hiện hoặc thông tin cần hỗ trợ..."
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          style={{ minHeight: 130 }}
          value={description}
          onChangeText={setDescription}
        />

        <Button
          title="Gửi yêu cầu hỗ trợ"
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
  label: { fontSize: FontSize.bodySm, fontWeight: '600', marginBottom: 8 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: FontSize.caption, fontWeight: '700' },
});
