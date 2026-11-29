import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { BorderRadius, Spacing } from '../../constants/theme';

// Props cho khối khung chờ tải (SkeletonBox)
interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

// Component khối placeholder có hiệu ứng nhấp nháy mờ khi đang tải dữ liệu
export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}) => {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  // Vòng lặp animation đổi độ mờ liên tục cho hiệu ứng shimmer
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
};

// Component danh sách thẻ skeleton mẫu dùng cho màn hình danh sách đang tải
export const CardSkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.row}>
            <SkeletonBox width={72} height={22} borderRadius={6} />
            <SkeletonBox width={54} height={14} borderRadius={6} />
          </View>
          <SkeletonBox width="88%" height={18} style={{ marginTop: 12 }} />
          <SkeletonBox width="64%" height={14} style={{ marginTop: 8 }} />
          <View style={[styles.row, { marginTop: 14 }]}>
            <SkeletonBox width={90} height={14} />
            <SkeletonBox width={70} height={14} />
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  card: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
