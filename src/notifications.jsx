import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { request } from './api';
import { useAuth } from './auth';
import { API } from './constant';
import { resolveNotification } from './routes';
import { fullDateTime, timeAgo } from './time';
import { useStore } from './store';
import { Icon } from './ui';

const REFRESH_MS = 30000;
const LATEST = 6;
const Ctx = createContext(null);
export const useNotifications = () => useContext(Ctx);

// Unread count, refreshed every 30 seconds while the tab is visible. version changes when lists should reload.
export function NotificationProvider({ children }) {
  const [unread, setUnread] = useState(0);
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(Date.now);
  const last = useRef(null); const client = useQueryClient();

  // More unread than before means someone else changed something, so the page and the menu counts are read again too.
  const show = useCallback(count => {
    if (count === last.current) return;
    if (last.current != null && count > last.current) client.invalidateQueries();
    last.current = count; setUnread(count); setVersion(v => v + 1);
  }, [client]);
  const refresh = useCallback(async () => {
    setNow(Date.now());
    try { show((await request(API.NOTIFICATIONS.UNREAD_COUNT)).unreadCount); } catch { /* keep the last count, the next refresh tries again */ }
  }, [show]);

  useEffect(() => {
    const tick = () => { if (!document.hidden) refresh(); };
    tick();
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [refresh]);

  const markRead = useCallback(async n => {
    if (n.isRead) return;
    await request(API.NOTIFICATIONS.READ(n.id), { method: 'PATCH' });
    await refresh();
  }, [refresh]);
  const markAllRead = useCallback(async () => show((await request(API.NOTIFICATIONS.READ_ALL, { method: 'PATCH' })).unreadCount), [show]);

  const value = useMemo(() => ({ unread, version, now, refresh, markRead, markAllRead }), [unread, version, now, refresh, markRead, markAllRead]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// One page of notifications. data stays on screen while a newer copy loads.
export function useNotificationPage(page, size, enabled = true) {
  const { version } = useNotifications();
  const [state, setState] = useState({ data: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let current = true;
    request(`${API.NOTIFICATIONS.LIST}?page=${page}&size=${size}`)
      .then(data => current && setState({ data, error: '' }))
      .catch(e => current && setState(s => ({ ...s, error: e.message })));
    return () => { current = false; };
  }, [page, size, enabled, version, attempt]);
  return { ...state, retry: () => setAttempt(a => a + 1) };
}

// Opens the page a notification is about, and marks it as read.
function useOpenNotification() {
  const auth = useAuth(); const nav = useNavigate(); const { toast } = useStore(); const { markRead } = useNotifications(); const client = useQueryClient();
  return n => {
    markRead(n).catch(() => {}); // still open the page, the notification only stays unread
    const { path, denied } = resolveNotification(n, auth);
    if (denied) toast("You can't open this any more", 'Your access to that page was removed.', 'warn');
    else { client.invalidateQueries(); nav(path); } // also when that page is already open: it may show old data
  };
}

export function NotificationItem({ n, onOpen }) {
  const { now } = useNotifications(); const open = useOpenNotification();
  return (
    <button className={`nt${n.isRead ? '' : ' unread'}`} onClick={() => { onOpen?.(); open(n); }}>
      <span className="nt-dot" aria-hidden="true" />
      <span className="nt-body">
        <b>{n.title}{!n.isRead && <span className="sr"> (unread)</span>}</b>
        <span>{n.message}</span>
        <span className="nt-time"><span>{timeAgo(n.createdAt, now)}</span><time dateTime={n.createdAt}>{fullDateTime(n.createdAt)}</time></span>
      </span>
    </button>
  );
}

export function MarkAllRead() {
  const { unread, markAllRead } = useNotifications(); const { toast } = useStore();
  return <button className="btn sm" disabled={!unread} onClick={() => markAllRead().catch(e => toast('Not marked as read', e.message, 'bad'))}>Mark all as read</button>;
}

export function NotificationBell() {
  const { unread, refresh } = useNotifications(); const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null); const button = useRef(null);
  const { data, error, retry } = useNotificationPage(0, LATEST, open);

  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  return (
    <div className="bell" ref={box}>
      <button ref={button} className="ib" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => { if (!open) refresh(); setOpen(!open); }}>
        <Icon n="bell" />{unread > 0 && <span className="bell-ct">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && <div className="bell-pop" role="region" aria-label="Latest notifications">
        <div className="bell-h"><b>Notifications</b><MarkAllRead /></div>
        <div className="bell-list">
          {error ? <div className="bell-msg" role="alert">{error} <button className="btn sm" onClick={retry}>Try again</button></div>
            : !data ? <div className="bell-msg">Loading…</div>
              : data.items.length ? data.items.map(n => <NotificationItem key={n.id} n={n} onOpen={() => setOpen(false)} />)
                : <div className="bell-msg">No notifications yet.</div>}
        </div>
        <button className="bell-all" onClick={() => { setOpen(false); nav('/notifications'); }}>See all notifications</button>
      </div>}
    </div>
  );
}
