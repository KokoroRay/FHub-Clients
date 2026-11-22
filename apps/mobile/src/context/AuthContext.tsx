import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { authApi } from '../services/api/authApi';
import { profileApi } from '../services/api/studentApi';
import { subscribeUnauthorized } from '../services/api/client';

export interface AuthContextType {
  currentUser: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  currentCampus: string;
  setCampus: (campusCode: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  googleLogin: (idToken: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus?: string;
    otpCode?: string;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentCampus, setCurrentCampus] = useState<string>('ALL');

  const clearLocalSession = useCallback(async () => {
    await AsyncStorage.multiRemove(['fhub_token', 'fhub_refresh_token', 'fhub_user']);
    setToken(null);
    setCurrentUser(null);
  }, []);

  const hydrateUserProfile = useCallback(async (baseUser: User) => {
    if (!baseUser.userId) return;
    try {
      const profile = await profileApi.getProfile(baseUser.userId);
      if (profile) {
        const merged: User = {
          ...baseUser,
          fullName: profile.displayName || profile.fullName || baseUser.fullName,
          displayName: profile.displayName || profile.fullName || baseUser.displayName,
          avatarUrl: profile.avatarUrl || baseUser.avatarUrl,
          coverUrl: profile.coverUrl || baseUser.coverUrl,
          bio: profile.bio ?? baseUser.bio,
          campus: profile.campusCode || baseUser.campus,
          campusId: profile.campusId ?? baseUser.campusId,
          majorCode: profile.majorCode || baseUser.majorCode,
          majorId: profile.majorId ?? baseUser.majorId,
          specializationCode: profile.specializationCode || baseUser.specializationCode,
          studentId: profile.studentCode || baseUser.studentId,
          karma: typeof profile.karma === 'number' ? profile.karma : baseUser.karma,
          links: profile.links ?? baseUser.links,
          mutedTags: profile.mutedTags ?? baseUser.mutedTags,
        };
        setCurrentUser(merged);
        await AsyncStorage.setItem('fhub_user', JSON.stringify(merged));
      }
    } catch {
      // Keep base auth user if profile service is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeUnauthorized(() => {
      setToken(null);
      setCurrentUser(null);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const [storedToken, storedUser, storedCampus] = await Promise.all([
          AsyncStorage.getItem('fhub_token'),
          AsyncStorage.getItem('fhub_user'),
          AsyncStorage.getItem('fhub_campus'),
        ]);

        if (storedCampus) {
          setCurrentCampus(storedCampus);
        }

        if (storedToken && storedUser) {
          const parsedUser: User = JSON.parse(storedUser);
          // Reject stale mock tokens from previous builds
          if (storedToken.startsWith('mock')) {
            await clearLocalSession();
          } else {
            setToken(storedToken);
            setCurrentUser(parsedUser);
            hydrateUserProfile(parsedUser);
          }
        }
      } catch (e) {
        console.warn('[AuthContext] Error restoring session:', e);
        await clearLocalSession();
      } finally {
        setIsLoading(false);
      }
    };

    loadSession();
  }, [clearLocalSession, hydrateUserProfile]);

  const setCampus = async (campusCode: string) => {
    setCurrentCampus(campusCode);
    await AsyncStorage.setItem('fhub_campus', campusCode).catch(() => {});
  };

  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    if (res.user.campus && currentCampus === 'ALL') {
      setCurrentCampus(res.user.campus);
      await AsyncStorage.setItem('fhub_campus', res.user.campus).catch(() => {});
    }
    hydrateUserProfile(res.user);
  };

  const googleLogin = async (idToken: string) => {
    const res = await authApi.googleLogin(idToken);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    if (res.user.campus && currentCampus === 'ALL') {
      setCurrentCampus(res.user.campus);
      await AsyncStorage.setItem('fhub_campus', res.user.campus).catch(() => {});
    }
    hydrateUserProfile(res.user);
  };

  const register = async (payload: {
    fullName: string;
    studentCode?: string;
    email: string;
    password: string;
    campus?: string;
    otpCode?: string;
  }) => {
    const res = await authApi.register(payload);
    await AsyncStorage.setItem('fhub_token', res.token);
    if (res.refreshToken) {
      await AsyncStorage.setItem('fhub_refresh_token', res.refreshToken);
    }
    await AsyncStorage.setItem('fhub_user', JSON.stringify(res.user));
    setToken(res.token);
    setCurrentUser(res.user);
    hydrateUserProfile(res.user);
  };

  const refreshProfile = async () => {
    if (currentUser) {
      await hydrateUserProfile(currentUser);
    }
  };

  const logout = async () => {
    try {
      const rt = await AsyncStorage.getItem('fhub_refresh_token');
      await authApi.logout(rt || undefined);
    } catch {
      // Always clear local session even if server logout fails
    } finally {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const gs = require('@react-native-google-signin/google-signin');
        await gs?.GoogleSignin?.signOut?.();
      } catch {
        // Ignore when running in Expo Go or not signed in with Google
      }
      await clearLocalSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        token,
        isAuthenticated: Boolean(token && currentUser),
        isLoading,
        currentCampus,
        setCampus,
        login,
        googleLogin,
        register,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
