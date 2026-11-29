import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkColors, LightColors, ThemeColors } from '../constants/colors';

// Chế độ giao diện sáng hoặc tối
type ThemeMode = 'light' | 'dark';

// Kiểu dữ liệu cung cấp bởi ThemeContext
interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'light',
  isDark: false,
  colors: LightColors,
  setThemeMode: async () => {},
  toggleTheme: async () => {},
});

const STORAGE_KEY = 'fhub_theme_mode';

// Provider quản lý giao diện sáng/tối và lưu lựa chọn vào AsyncStorage
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>('light');

  // Khôi phục chế độ giao diện đã lưu khi khởi động ứng dụng
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light') {
          setMode(saved);
        }
      })
      .catch(() => {});
  }, []);

  // Cập nhật chế độ giao diện và lưu lại vào AsyncStorage
  const setThemeMode = async (nextMode: ThemeMode) => {
    setMode(nextMode);
    await AsyncStorage.setItem(STORAGE_KEY, nextMode).catch(() => {});
  };

  // Chuyển đổi qua lại giữa chế độ sáng và tối
  const toggleTheme = async () => {
    await setThemeMode(mode === 'dark' ? 'light' : 'dark');
  };

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === 'dark',
      colors: mode === 'dark' ? DarkColors : LightColors,
      setThemeMode,
      toggleTheme,
    }),
    [mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// Hook truy cập bảng màu và trạng thái theme hiện tại
export const useTheme = () => useContext(ThemeContext);
