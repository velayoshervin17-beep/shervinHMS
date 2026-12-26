import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { currentSession, newSession, request, setApiHandlers } from './api';
import { API } from './constant';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

// Same rule as the backend: super admin always passes, otherwise the module must be on and the action allowed.
export function makeCan(user) {
  if (!user) return () => false;
  if (user.role.name === 'SUPER_ADMIN') return () => true;
  const modules = Object.fromEntries(user.role.permissions.map(p => [p.module, p]));
  return (module, action = 'VIEW') => Boolean(modules[module]?.enabled && modules[module].actions[action]);
}

// status: loading, guest, user or error. ended: why the last session stopped (expired or signed-out).
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, ended: null });

  const end = useCallback(ended => { newSession(); setState({ status: 'guest', user: null, ended }); }, []);

  // Only the backend can tell if the cookie is still good, so ask it who is signed in.
  const load = useCallback(async () => {
    const session = currentSession();
    try {
      const user = await request(API.AUTH.ME, { auth: false });
      if (currentSession() === session) setState({ status: 'user', user, ended: null });
    } catch (e) {
      if (currentSession() !== session) return;
      // Keep the current user through a short outage.
      if (e.status === 401) setState(s => ({ status: 'guest', user: null, ended: s.user ? 'expired' : s.ended }));
      else setState(s => (s.user ? s : { ...s, status: 'error', message: e.message }));
    }
  }, []);
  // A guest has nothing to refresh.
  const signedIn = state.status === 'user';
  const refresh = useCallback(() => { if (signedIn) load(); }, [signedIn, load]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setApiHandlers({ onExpired: () => end('expired'), onForbidden: refresh });
    window.addEventListener('focus', refresh);
    return () => { window.removeEventListener('focus', refresh); setApiHandlers({}); };
  }, [end, refresh]);

  const login = useCallback(async (email, password) => {
    await request(API.AUTH.LOGIN, { method: 'POST', body: { email, password }, auth: false });
    newSession();
    const user = await request(API.AUTH.ME, { auth: false });
    setState({ status: 'user', user, ended: null });
  }, []);
  // The backend ends the old session and sends a new cookie.
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    await request(API.AUTH.CHANGE_PASSWORD, { method: 'POST', body: { currentPassword, newPassword } });
    newSession();
    setState(s => ({ ...s, user: { ...s.user, mustChangePassword: false } }));
    load();
  }, [load]);
  // Only the backend can remove the cookie, so the user stays signed in when it cannot be reached.
  const logout = useCallback(async () => {
    await request(API.AUTH.LOGOUT, { method: 'POST', auth: false });
    end('signed-out');
  }, [end]);
  const clearEnded = useCallback(() => setState(s => (s.ended ? { ...s, ended: null } : s)), []);
  const retry = useCallback(() => { setState(s => ({ ...s, status: 'loading' })); load(); }, [load]);

  const value = useMemo(() => ({ ...state, can: makeCan(state.user), login, changePassword, logout, clearEnded, retry, refresh }), [state, login, changePassword, logout, clearEnded, retry, refresh]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// <Can module="VITAL_SIGNS" action="WRITE">…</Can>
export function Can({ module, action = 'VIEW', children }) {
  return useAuth().can(module, action) ? children : null;
}
