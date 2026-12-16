import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, createFlockWebSocket, getStoredToken, setStoredToken } from '@/lib/api';
import type { UserProfile } from '@shared/types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  unreadNotifications: number;
  darkMode: boolean;
  toggleDarkMode: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    home_city?: string;
    preferred_travel_style?: string;
    travel_interests?: string[];
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('xw_theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('xw_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  const refreshUnreadCount = useCallback(async () => {
    if (!getStoredToken()) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await apiFetch<{ unread_count: number }>('/notifications');
      setUnreadNotifications(data.unread_count || 0);
    } catch {
      setUnreadNotifications(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: UserProfile }>('/auth/me');
      setUser(data.user);
      await refreshUnreadCount();
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    const ws = createFlockWebSocket();
    if (!ws) return;
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'notification') {
          setUnreadNotifications((c) => c + 1);
        }
      } catch {
        // Ignore
      }
    };
    return () => ws.close();
  }, [user]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiFetch<{ user: UserProfile; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      await refreshUnreadCount();
    },
    [refreshUnreadCount],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      full_name: string;
      home_city?: string;
      preferred_travel_style?: string;
      travel_interests?: string[];
    }) => {
      const data = await apiFetch<{ user: UserProfile; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(data.token);
      setUser(data.user);
      setUnreadNotifications(0);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
        darkMode,
        toggleDarkMode,
        login,
        register,
        logout,
        refreshUser,
        refreshUnreadCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
