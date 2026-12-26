import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth } from './auth';
import { findPage, parentOf } from './routes';

// Remembers the pages this user opened, in order, so Back returns to the page they really came from.
// Kept in sessionStorage so it survives a reload. It belongs to one user and is dropped at sign-out.
const STORE_KEY = 'hms.pageHistory';
const HistoryCtx = createContext(null);

const same = (entry, loc) => entry?.key === loc.key && entry.pathname === loc.pathname;

export function nextEntries(entries, loc, type) {
  if (same(entries.at(-1), loc)) return entries;
  const entry = { key: loc.key, pathname: loc.pathname };
  if (type === 'REPLACE') return [...entries.slice(0, -1), entry];
  if (type === 'POP') {
    const i = entries.findLastIndex(e => same(e, loc));
    if (i >= 0) return entries.slice(0, i + 1);
  }
  return [...entries, entry];
}

const load = userId => {
  try { const s = JSON.parse(sessionStorage.getItem(STORE_KEY)); return s?.userId === userId ? s.entries : []; } catch { return []; }
};
export const clearPageHistory = () => sessionStorage.removeItem(STORE_KEY);

export function PageHistoryProvider({ children }) {
  const { user } = useAuth(); const { userId } = user;
  const loc = useLocation(); const type = useNavigationType();
  const [saved, setSaved] = useState(() => load(userId));
  const entries = useMemo(() => nextEntries(saved, loc, type), [saved, loc, type]);
  useEffect(() => {
    setSaved(entries);
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ userId, entries }));
  }, [entries, userId]);
  return <HistoryCtx.Provider value={entries}>{children}</HistoryCtx.Provider>;
}

// back() returns to the last different page. A page opened directly has none, so it goes to its parent page.
export function useBack() {
  const entries = useContext(HistoryCtx); const auth = useAuth(); const nav = useNavigate(); const { pathname } = useLocation();
  const i = entries.findLastIndex(e => e.pathname !== pathname);
  const target = i >= 0 ? entries[i].pathname : parentOf(pathname, auth);
  const steps = entries.length - 1 - i;
  const back = useCallback(() => (i >= 0 ? nav(-steps) : nav(target, { replace: true })), [i, steps, target, nav]);
  return { back, label: findPage(target)?.label || 'previous page' };
}
