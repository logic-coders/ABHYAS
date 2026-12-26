'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { SafeUser, ExamCode } from '@/lib/types';

interface AuthContextType {
  user: SafeUser | null;
  isLoading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{
    success: boolean;
    error?: string;
    user?: SafeUser;
    requiresExamSelection?: boolean;
    dashboardPath?: string | null;
  }>;
  register: (
    name: string,
    email: string,
    password: string,
    selectedExam: ExamCode
  ) => Promise<{
    success: boolean;
    error?: string;
    user?: SafeUser;
    dashboardPath?: string;
  }>;
  selectExam: (
    examCode: ExamCode
  ) => Promise<{
    success: boolean;
    error?: string;
    dashboardPath?: string;
  }>;
  updateProfileName: (
    name: string
  ) => Promise<{
    success: boolean;
    error?: string;
    user?: SafeUser;
  }>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      // Not authenticated
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Login failed' };
      }

      setUser(data.user);
      return {
        success: true,
        user: data.user,
        requiresExamSelection: Boolean(data.requiresExamSelection),
        dashboardPath: data.dashboardPath || null,
      };
    } catch {
      return { success: false, error: 'Network error' };
    }
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, selectedExam: ExamCode) => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, selectedExam }),
        });

        const data = await res.json();

        if (!res.ok) {
          return { success: false, error: data.error || 'Registration failed' };
        }

        setUser(data.user);
        return { success: true, user: data.user, dashboardPath: data.dashboardPath };
      } catch {
        return { success: false, error: 'Network error' };
      }
    },
    []
  );

  const selectExam = useCallback(async (examCode: ExamCode) => {
    try {
      const res = await fetch('/api/auth/select-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Could not save examination selection' };
      }
      setUser(data.user);
      return { success: true, dashboardPath: data.dashboardPath };
    } catch {
      return { success: false, error: 'Network error' };
    }
  }, []);

  const updateProfileName = useCallback(async (name: string) => {
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Could not update name' };
      }
      setUser(data.user);
      return { success: true, user: data.user };
    } catch {
      return { success: false, error: 'Network error' };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      window.location.href = '/';
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, selectExam, updateProfileName, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
