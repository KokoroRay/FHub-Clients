import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { Button } from './Button';
import { studentSupportTicketApi } from '../../services/api/studentApi';
import { extractApiError } from '../../utils/formatters';

// Props cho Modal báo cáo nội dung vi phạm
interface ReportContentModalProps {
  visible: boolean;
  onClose: () => void;
  targetType: 'QUESTION' | 'ARTICLE' | 'WORKFLOW' | 'STUDY_MATERIAL' | 'REVIEW' | string;
  targetId: number | string;
  targetTitle?: string;
}

// Danh sách lý do báo cáo nội dung mặc định
const REASONS = [
  { code: 'SPAM', label: 'Spam / Quảng cáo không phù hợp' },
  { code: 'INAPPROPRIATE', label: 'Nội dung không phù hợp / Ngôn từ xúc phạm' },
  { code: 'COPYRIGHT', label: 'Vi phạm bản quyền / Tài liệu cấm chia sẻ' },
  { code: 'MISINFORMATION', label: 'Thông tin sai lệch về môn học / học vụ' },
  { code: 'OTHER', label: 'Lý do khác' },
];

// Component Modal cho phép người dùng chọn lý do và gửi báo cáo nội dung vi phạm
export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  visible,
  onClose,
  targetType,
  targetId,
  targetTitle,
}) => {
  const { colors } = useTheme();
  const [selectedReason, setSelectedReason] = useState('SPAM');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Gửi yêu cầu báo cáo nội dung lên API và đặt lại form khi thành công
  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await studentSupportTicketApi.reportContent({
        targetType,
        targetId,
        targetTitle,
        reason: selectedReason,
        details: details.trim(),
      });
      Alert.alert(
        'Đã gửi báo cáo',
        'Cảm ơn bạn đã báo cáo. Đội ngũ Moderator FHub sẽ xem xét nội dung này.'
      );
      setDetails('');
      onClose();
    } catch (err) {
      Alert.alert('Không thể gửi báo cáo', extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.overlay, { backgroundColor: colors.overlayTranslucent }]}
      >
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Feather name="flag" size={18} color={colors.danger} />
              <Text style={[styles.title, { color: colors.text }]}>Báo cáo nội dung</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="x" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {targetTitle ? (
            <Text style={[styles.targetPreview, { color: colors.textSecondary }]} numberOfLines={2}>
              Nội dung: {targetTitle}
            </Text>
          ) : null}

          <View style={styles.reasonList}>
            {REASONS.map((r) => {
              const active = selectedReason === r.code;
              return (
                <TouchableOpacity
                  key={r.code}
                  style={[
                    styles.reasonItem,
                    {
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primaryLight : colors.background,
                    },
                  ]}
                  onPress={() => setSelectedReason(r.code)}
                >
                  <Feather
                    name={active ? 'check-circle' : 'circle'}
                    size={16}
                    color={active ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.reasonText,
                      { color: active ? colors.primary : colors.text },
                    ]}
                  >
                    {r.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={[
              styles.textArea,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Mô tả chi tiết thêm (không bắt buộc)..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            value={details}
            onChangeText={setDetails}
            textAlignVertical="top"
          />

          <View style={styles.actions}>
            <Button title="Hủy" variant="outline" onPress={onClose} style={{ flex: 1 }} />
            <Button
              title="Gửi báo cáo"
              variant="danger"
              loading={submitting}
              onPress={handleSubmit}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  sheet: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontSize: FontSize.titleSm,
    fontWeight: '700',
  },
  targetPreview: {
    fontSize: FontSize.bodySm,
    marginBottom: Spacing.md,
  },
  reasonList: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  reasonText: {
    fontSize: FontSize.bodySm,
    fontWeight: '500',
    flex: 1,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    minHeight: 76,
    fontSize: FontSize.body,
    marginBottom: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
