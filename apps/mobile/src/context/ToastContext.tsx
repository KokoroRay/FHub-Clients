import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from './ThemeContext';
import { BorderRadius, FontSize, Spacing } from '../constants/theme';

// Phân loại thông báo nhanh (Toast)
type ToastType = 'success' | 'error' | 'info' | 'warning';

// Trạng thái hiển thị hiện tại của Toast
interface ToastState {
  visible: boolean;
  type: ToastType;
  title: string;
  message?: string;
}

// Các phương thức hiển thị Toast cung cấp qua ToastContext
interface ToastContextType {
  show: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextType>({
  show: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
  warning: () => {},
});

// Provider quản lý và hiển thị thông báo nổi (Toast) ở đầu màn hình
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    type: 'info',
    title: '',
  });
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ẩn Toast với hiệu ứng trượt lên và mờ dần
  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -100, duration: 200, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    });
  }, [opacity, translateY]);

  // Hiển thị Toast mới, chạy hiệu ứng trượt xuống và hẹn giờ tự động đóng
  const show = useCallback(
    (type: ToastType, title: string, message?: string) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ visible: true, type, title, message });
      translateY.setValue(-90);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }),
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();

      timerRef.current = setTimeout(hide, type === 'error' ? 4000 : 2800);
    },
    [hide, opacity, translateY]
  );

  const value: ToastContextType = {
    show,
    success: (t, m) => show('success', t, m),
    error: (t, m) => show('error', t, m),
    info: (t, m) => show('info', t, m),
    warning: (t, m) => show('warning', t, m),
  };

  // Bảng màu nhấn và icon tương ứng với từng loại Toast
  const palette: Record<ToastType, { accent: string; bg: string; icon: keyof typeof Feather.glyphMap }> = {
    success: { accent: colors.success, bg: colors.successLight, icon: 'check-circle' },
    error: { accent: colors.danger, bg: colors.dangerLight, icon: 'alert-circle' },
    warning: { accent: colors.warning, bg: colors.warningLight, icon: 'alert-triangle' },
    info: { accent: colors.primary, bg: colors.primaryLight, icon: 'info' },
  };
  const activeStyle = palette[toast.type];

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast.visible && (
        <Animated.View
          style={[
            styles.wrapper,
            {
              top: insets.top + 10,
              opacity,
              transform: [{ translateY }],
            },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={hide}
            style={[
              styles.card,
              {
                backgroundColor: isDark ? '#323438' : '#FFFFFF',
                borderColor: activeStyle.accent,
              },
            ]}
          >
            <View style={[styles.iconBadge, { backgroundColor: activeStyle.bg }]}>
              <Feather name={activeStyle.icon} size={18} color={activeStyle.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {toast.title}
              </Text>
              {toast.message ? (
                <Text style={[styles.msg, { color: colors.textSecondary }]} numberOfLines={3}>
                  {toast.message}
                </Text>
              ) : null}
            </View>
            <Feather name="x" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

// Hook gọi hiển thị thông báo nhanh (Toast) ở bất kỳ màn hình nào
export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 9999,
    elevation: 20,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderLeftWidth: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: FontSize.body,
    fontWeight: '700',
  },
  msg: {
    fontSize: FontSize.bodySm,
    marginTop: 2,
    lineHeight: 18,
  },
});
