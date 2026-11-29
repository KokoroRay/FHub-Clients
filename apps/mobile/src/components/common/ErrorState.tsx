import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { Button } from './Button';

// Props cho component ErrorState
interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

// Component hiển thị trạng thái lỗi kết nối/tải dữ liệu kèm nút thử lại
export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Không thể tải dữ liệu',
  message = 'Đã có lỗi khi kết nối đến máy chủ FHub. Vui lòng thử lại.',
  onRetry,
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.dangerLight }]}>
        <Feather name="wifi-off" size={24} color={colors.danger} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry && (
        <Button
          title="Thử lại"
          onPress={onRetry}
          size="sm"
          style={styles.retryBtn}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
    marginVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.titleSm,
    fontWeight: '700',
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  message: {
    fontSize: FontSize.bodySm,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  retryBtn: {
    minWidth: 120,
  },
});
