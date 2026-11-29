import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity, StyleProp } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, Spacing } from '../../constants/theme';

// Props cho component Card
interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  noPadding?: boolean;
}

// Component khung thẻ (Card) có thể nhấn được nếu truyền onPress
export const Card: React.FC<CardProps> = ({
  children,
  style,
  onPress,
  noPadding = false,
}) => {
  const { colors, isDark } = useTheme();

  // Tổng hợp style thẻ theo theme sáng/tối và tuỳ chọn padding
  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    {
      backgroundColor: colors.card,
      borderColor: colors.border,
      shadowOpacity: isDark ? 0 : 0.04,
    },
    !noPadding && styles.padding,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={cardStyle}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 1,
  },
  padding: {
    padding: Spacing.lg,
  },
});
