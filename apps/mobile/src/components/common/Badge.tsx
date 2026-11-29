import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, FontSize } from '../../constants/theme';

// Kiểu biến thể màu sắc của huy hiệu (Badge)
type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral';

// Props cho component Badge
interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

// Component hiển thị nhãn/huy hiệu trạng thái nhỏ gọn
export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'primary',
  size = 'sm',
  style,
}) => {
  const { colors } = useTheme();

  // Bảng ánh xạ màu nền và màu chữ theo từng variant
  const palette: Record<BadgeVariant, { bg: string; text: string }> = {
    primary: { bg: colors.primaryLight, text: colors.primary },
    success: { bg: colors.successLight, text: colors.success },
    warning: { bg: colors.warningLight, text: colors.warning },
    danger: { bg: colors.dangerLight, text: colors.danger },
    info: { bg: colors.infoLight, text: colors.info },
    purple: { bg: colors.purpleLight, text: colors.purple },
    neutral: { bg: colors.surfaceSubtle, text: colors.textSecondary },
  };

  const { bg, text } = palette[variant] || palette.primary;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg },
        size === 'md' && styles.md,
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: text },
          size === 'md' && styles.mdText,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
    alignSelf: 'flex-start',
  },
  md: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  text: {
    fontSize: FontSize.caption,
    fontWeight: '700',
  },
  mdText: {
    fontSize: FontSize.bodySm,
  },
});
