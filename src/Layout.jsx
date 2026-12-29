import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { HOSPITAL_NAME } from './constant';
import { useBack } from './pageHistory';
import { NotificationBell, NotificationProvider } from './notifications';
import { canOpen, findPage, menuFor } from './routes';
import { newClient, useAdmissionRequests, useAlerts } from './queries';
import { UserMenu } from './components/UserMenu';
import { Icon, Empty } from './ui';


// Requests that wait for a decision.
function RequestCount() {
  const n = useAdmissionRequests({ status: 'REQUESTED', size: 1 }).data?.totalItems;
  return n > 0 ? <span className="ct">{n}</span> : null;
}

// New alerts, for a doctor only their own.
function AlertCount() {
  const n = useAlerts({ status: 'NEW', doctorId: useAuth().user.doctorProfileId, size: 1 }).data?.totalItems;
  return n > 0 ? <span className="ct r">{n}</span> : null;
}

export default function Layout({ onGuestView }) {
  const [client] = useState(newClient); // made at sign-in and dropped at sign-out, so records never pass to the next user
  const auth = useAuth();
  const { pathname } = useLocation();
  const { back, label } = useBack();
  const page = findPage(pathname);
  return (
    <QueryClientProvider client={client}><NotificationProvider><div className="app">
      <aside className="side">
        <div className="brand"><span className="logo"><Icon n="heart-pulse" /></span><div>ShervinHMS<small>Hospital Management System</small></div></div>
        {menuFor(auth).map(g => <div key={g.section}><div className="nl">{g.section}</div>
          {g.items.map(i => (
            <NavLink key={i.path} to={i.path} end={['/', '/appointments', '/admissions', '/wards'].includes(i.path)} className={({ isActive }) => `ni${isActive ? ' on' : ''}`}>
              <Icon n={i.icon} />{i.label}{i.count === 'req' && <RequestCount />}{i.count === 'alert' && <AlertCount />}
            </NavLink>))}
        </div>)}
      </aside>
      <div className="main">
        <div className="top">
          <div className="crumb">{HOSPITAL_NAME} / <b>{page?.label || 'Page not found'}</b></div>
          <div className="user">
            <button type="button" className="btn sm" onClick={onGuestView}><Icon n="door" s />Guest view</button>
            <NotificationBell />
            <UserMenu />
          </div>
        </div>
        <main className="page">
          {pathname !== '/' && <div><button className="btn sm" onClick={back}><span className="flip"><Icon n="arrow" s /></span>Back to {label}</button></div>}
          {!page ? <Empty title="Page not found" body="Check the address, or choose a page from the menu." />
            : !canOpen(page, auth) ? <Empty icon="shield" title="You don't have access to this page" body="Ask an administrator if you need it for your work." />
              : <Outlet />}
        </main>
      </div>
    </div></NotificationProvider></QueryClientProvider>
  );
}
