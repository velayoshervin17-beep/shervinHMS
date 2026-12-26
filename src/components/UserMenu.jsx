import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth';
import { roleName } from '../format';
import { useStore } from '../store';
import { Avatar, Icon } from '../ui';

// The signed-in user's name in the top bar. A click opens the list with My profile and Sign out.
export function UserMenu() {
  const { user, logout } = useAuth(); const { toast } = useStore();
  const [open, setOpen] = useState(false); const box = useRef(null); const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', outside); document.addEventListener('focusin', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  const signOut = () => { setOpen(false); logout().catch(e => toast('Not signed out', e.message, 'bad')); };
  return (
    <div className="um" ref={box}>
      <button ref={button} className="um-b" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={user.displayName} src={user.photoUrl} tone="n" /><span><b>{user.displayName}</b><small>{roleName(user.role.name)}</small></span><Icon n="chev" s />
      </button>
      {open && <div className="rmenu">
        {/* The My profile page does not exist yet. */}
        <button disabled><Icon n="user" s />My profile<small>Coming later</small></button>
        <button onClick={signOut}><Icon n="out" s />Sign out</button>
      </div>}
    </div>
  );
}
