import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, FontSize } from '../../constants/theme';

// Props cho component Button dùng chung
interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

// Component nút bấm chuẩn hỗ trợ nhiều biến thể, kích thước và trạng thái loading
export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  textStyle,
}) => {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  // Cấu hình màu nền, màu chữ và màu viền theo variant
  const bgMap = {
    primary: colors.primary,
    secondary: colors.primaryLight,
    outline: 'transparent',
    ghost: 'transparent',
    danger: colors.danger,
  };

  const textMap = {
    primary: '#FFFFFF',
    secondary: colors.primary,
    outline: colors.text,
    ghost: colors.primary,
    danger: '#FFFFFF',
  };

  const borderMap = {
    primary: colors.primary,
    secondary: colors.primaryLight,
    outline: colors.border,
    ghost: 'transparent',
    danger: colors.danger,
  };

  const padY = size === 'sm' ? 8 : size === 'lg' ? 14 : 11;
  const padX = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.btn,
        {
          backgroundColor: bgMap[variant],
          borderColor: borderMap[variant],
          paddingVertical: padY,
          paddingHorizontal: padX,
          opacity: isDisabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textMap[variant]} />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.text,
              {
                color: textMap[variant],
                fontSize: size === 'sm' ? FontSize.bodySm : FontSize.body,
              },
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  text: {
    fontWeight: '700',
  },
});
