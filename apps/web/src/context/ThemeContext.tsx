import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { profileApi } from '../services/api/studentApi';

// Chế độ giao diện sáng/tối hỗ trợ trong ứng dụng
export type AppTheme = 'light' | 'dark';

// Kiểu dữ liệu cung cấp bởi ThemeContext
interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// Lấy chế độ giao diện ban đầu từ localStorage hoặc tùy chọn người dùng (mặc định sáng)
const getInitialTheme = (): AppTheme => {
  // 1. Kiểm tra khóa lưu giao diện trực tiếp
  const cachedTheme = localStorage.getItem('fhub_theme');
  if (cachedTheme === 'light' || cachedTheme === 'dark') {
    return cachedTheme;
  }

  // 2. Kiểm tra đối tượng tùy chọn người dùng đã lưu
  try {
    const prefs = localStorage.getItem('fhub_user_preferences');
    if (prefs) {
      const parsed = JSON.parse(prefs);
      if (parsed.themeMode === 'dark') return 'dark';
      if (parsed.themeMode === 'light') return 'light';
    }
  } catch {}

  // Mặc định sử dụng giao diện sáng
  return 'light';
};

// Provider quản lý chế độ sáng/tối, áp dụng class CSS lên DOM và đồng bộ giữa các tab / backend
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(getInitialTheme);

  // Cập nhật class 'dark' và thuộc tính colorScheme trên thẻ gốc HTML
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [theme]);

  const setTheme = useCallback((newTheme: AppTheme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('fhub_theme', newTheme);

      // Đồng bộ chế độ giao diện vào JSON tùy chọn người dùng
      const prefsStr = localStorage.getItem('fhub_user_preferences');
      const prefs = prefsStr ? JSON.parse(prefsStr) : {};
      prefs.themeMode = newTheme;
      localStorage.setItem('fhub_user_preferences', JSON.stringify(prefs));

      // Cập nhật bất đồng bộ lên backend hồ sơ nếu đã đăng nhập
      const token = localStorage.getItem('fhub_token') || sessionStorage.getItem('fhub_token');
      if (token) {
        profileApi.updateFeedPreferences({ themeMode: newTheme as any }).catch(() => {});
      }
    } catch (e) {
      console.warn('Failed to persist theme preference:', e);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  // Lắng nghe thay đổi chế độ giao diện từ các tab trình duyệt khác
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'fhub_theme' && e.newValue) {
        if (e.newValue === 'light' || e.newValue === 'dark') {
          setThemeState(e.newValue);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        isDark: theme === 'dark',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

// Hook truy cập chế độ sáng/tối hiện tại từ ThemeContext
export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
