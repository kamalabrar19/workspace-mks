import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, request } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    setConnectionError('');
    try {
      const data = await api.auth.status();
      setNeedsSetup(Boolean(data.needsSetup));
      setUser(data.user || null);
    } catch (err) {
      setUser(null);
      setConnectionError(
        err?.message || 'Tidak dapat terhubung ke server API MKS Workspace (port 3001).'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    if (!user?.id) return;
    const events = new EventSource('/api/home/events');
    const update = () => api.auth.status().then(data => setUser(data.user || null)).catch(() => {});
    events.addEventListener('board_update', update);
    events.addEventListener('connected', update);
    return () => events.close();
  }, [user?.id]);

  const login = useCallback(async (username, password) => {
    const data = await api.auth.login({ username, password });
    setUser(data.user);
    setNeedsSetup(false);
    setConnectionError('');
    return data.user;
  }, []);

  const setupAdmin = useCallback(async (payload) => {
    const data = await api.auth.setup(payload);
    setUser(data.user);
    setNeedsSetup(false);
    setConnectionError('');
    return data.user;
  }, []);

  const updatePreferences = useCallback(async (body) => {
    const data = await request('/api/auth/preferences', { method: 'PATCH', body });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await api.auth.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        needsSetup,
        connectionError,
        loading,
        login,
        setupAdmin,
        logout,
        refreshAuth,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
