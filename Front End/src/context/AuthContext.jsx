import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/api';

const LEGACY_STORAGE_KEY = 'unitrack_user';

const AuthContext = createContext(null);

export function getHomePathForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'instructor') return '/instructor';
  return '/profile';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      return;
    }
    try {
      const data = await authApi.me();
      setUser(data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback((userData) => {
    setUser(userData || null);
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      return;
    }
    try {
      await authApi.logout();
    } catch {
      return;
    }
  }, []);

  const updateUser = useCallback((updatedData) => {
    setUser((prev) => (prev ? { ...prev, ...updatedData } : updatedData));
  }, []);

  const value = useMemo(
    () => ({ user, authLoading, login, logout, updateUser, restoreSession }),
    [user, authLoading, login, logout, updateUser, restoreSession]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
