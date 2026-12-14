import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { get, post, setCsrf, onUnauthenticated } from '../api/client.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null });

  const refresh = useCallback(async () => {
    try {
      const { data } = await get('/auth/me');
      setCsrf(data.csrfToken);
      setState({ loading: false, user: data.user });
    } catch {
      setState({ loading: false, user: null });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => onUnauthenticated(() => setState({ loading: false, user: null })), []);

  const login = async (username, password) => {
    const { data } = await post('/auth/login', { username, password });
    setCsrf(data.csrfToken);
    setState({ loading: false, user: data.user });
    return data.user;
  };
  const logout = async () => {
    try { await post('/auth/logout'); } catch { /* sesi mungkin sudah habis */ }
    setCsrf(null);
    setState({ loading: false, user: null });
  };

  const isAdmin = state.user?.role === 'ADMIN';
  return <AuthCtx.Provider value={{ ...state, isAdmin, login, logout, refresh }}>{children}</AuthCtx.Provider>;
}
