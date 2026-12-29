import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { HOSPITAL_NAME } from './constant';
import { ToastProvider } from './store';
import { PageHistoryProvider, clearPageHistory } from './pageHistory';
import { resolveAfterLogin } from './routes';
import Layout from './Layout';
import { ChangePassword } from './pages/Guest';
import { Icon } from './ui';

const GUEST_PATHS = ['/', '/login', '/book'];

const Brand = () => <Link to="/" className="brand site-brand"><span className="logo"><Icon n="heart-pulse" /></span>ShervinHMS</Link>;

function SiteHeader({ signedInUser, onBack }) {
  return (
    <header className="phd">
      <Brand />
      <nav className="pnav" aria-label="Main"><NavLink to="/" end>Home</NavLink><NavLink to="/book">Book an appointment</NavLink></nav>
      <span className="sp" />
      {signedInUser ? <>
        <span className="sub sm">Signed in as <b>{signedInUser.displayName}</b></span>
        <button type="button" className="btn a" onClick={onBack}>Back to staff app</button>
      </> : <Link className="btn" to="/login">Sign in</Link>}
    </header>
  );
}

function SiteFooter() {
  return <footer className="foot"><span>© {new Date().getFullYear()} {HOSPITAL_NAME}</span><span>Sign-in is for authorized hospital staff</span></footer>;
}

// Guests:    header, page, footer.
// Signed in: the app with its own menu, unless the user switched to Guest view (or opened /book).
export default function AppShell() {
  const auth = useAuth(); const { status, user, message, ended, clearEnded, retry } = auth;
  const loc = useLocation(); const navigate = useNavigate();
  // Tied to the signed-in user, so signing out or switching accounts never leaves Guest view on.
  const [guestUserId, setGuestUserId] = useState(null);
  const guestPage = GUEST_PATHS.includes(loc.pathname);
  // Signed-in staff can open the public site from the "Guest view" shortcut, or by going straight to /book.
  const viewingGuest = status === 'user' && ((guestUserId != null && guestUserId === user.userId) || loc.pathname === '/book');
  const enterGuest = () => { setGuestUserId(user.userId); navigate('/book'); };
  const leaveGuest = () => { setGuestUserId(null); navigate('/'); };

  useEffect(() => { if (status === 'guest') clearPageHistory(); }, [status]);
  useEffect(() => { if (ended === 'signed-out' && guestPage) clearEnded(); }, [ended, guestPage, clearEnded]);

  if (status === 'loading') return <div className="loading">Checking your sign-in…</div>;
  if (status === 'error') return <div className="loading"><div className="col" style={{ alignItems: 'center' }}><span role="alert">{message}</span><button className="btn a" onClick={retry}>Try again</button></div></div>;
  if (status === 'user' && user.mustChangePassword) return <div className="pub"><main className="site-main"><ChangePassword /></main><SiteFooter /></div>;
  if (status === 'user' && loc.pathname === '/login') return <Navigate to={resolveAfterLogin(loc.state?.from, auth)} replace />;
  // The key starts over when another tab has signed in as someone else, because all tabs share the cookie.
  if (status === 'user' && !viewingGuest) return <PageHistoryProvider key={user.userId}><ToastProvider><Layout onGuestView={enterGuest} /></ToastProvider></PageHistoryProvider>;

  // Signing out goes home. Any other guest on a private page signs in first, then returns to that page.
  if (status !== 'user' && !guestPage) return ended === 'signed-out' ? <Navigate to="/" replace /> : <Navigate to="/login" replace state={{ from: { pathname: loc.pathname, search: loc.search } }} />;
  return (
    <div className="pub">
      <SiteHeader signedInUser={viewingGuest ? user : null} onBack={leaveGuest} />
      {viewingGuest && <div className="gvb" role="status"><Icon n="info" s /><span>Guest view — your staff session stays active while you use the public site.</span></div>}
      <main className="site-main"><Outlet context={{ guestView: viewingGuest }} /></main>
      <SiteFooter />
    </div>
  );
}
