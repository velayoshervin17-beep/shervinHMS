import { createPortal } from 'react-dom';
import { cloneElement, isValidElement, useEffect, useId, useRef, useState } from 'react';

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', users: 'M16 21v-2a4 4 0 00-8 0v2M12 11a4 4 0 100-8 4 4 0 000 8M22 21v-2a4 4 0 00-3-3.9M2 21v-2a4 4 0 013-3.9',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', user: 'M20 21a8 8 0 00-16 0M12 11a4 4 0 100-8 4 4 0 000 8',
  cal: 'M3 6h18v15H3zM3 10h18M8 3v4M16 3v4', bed: 'M3 18V7M3 13h18v5M21 18v-3a3 3 0 00-3-3h-7v1M7 12a2 2 0 100-4 2 2 0 000 4',
  clip: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4', grid: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  pill: 'M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7zM8.5 8.5l7 7', heart: 'M3 12h4l3-8 4 16 3-8h4', bell: 'M18 8a6 6 0 00-12 0c0 7-3 8-3 8h18s-3-1-3-8M10 21h4',
  steth: 'M6 3v6a4 4 0 008 0V3M10 13v3a5 5 0 0010 0v-2M20 12a2 2 0 100-4 2 2 0 000 4', nurse: 'M12 3l7 3v4H5V6zM12 6v2M11 7h2M5 21a7 7 0 0114 0M12 14a3 3 0 100-6',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', search: 'M11 18a7 7 0 100-14 7 7 0 000 14M21 21l-5-5', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-11',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 11v5M12 8v.01',
  alert: 'M12 3l10 18H2zM12 10v4M12 17v.5', flask: 'M9 3h6M10 3v6l-6 11h16L14 9V3', arrow: 'M5 12h14M13 6l6 6-6 6', swap: 'M7 7h13l-3-3M17 17H4l3 3',
  door: 'M4 21h16M6 21V3h10v18M13 12h.5', log: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5', cog: 'M12 15a3 3 0 100-6 3 3 0 000 6M19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2',
  dots: 'M12 5h.01M12 12h.01M12 19h.01', chev: 'M6 9l6 6 6-6', out: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
  camera: 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 100-8 4 4 0 000 8', upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', image: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 7v5l3 2',
  'heart-pulse': 'M3 12h3l2-5 4 10 2-5h5M20.8 8.6A4.5 4.5 0 0012 6.4a4.5 4.5 0 00-8.8 2.2c0 3.1 2.2 5.5 8.8 10.4 6.6-4.9 8.8-7.3 8.8-10.4Z',
  'arrow-right': 'M5 12h14M13 6l6 6-6 6', 'arrow-left': 'M19 12H5M11 6l-6 6 6 6',
  'chevron-left': 'M15 18l-6-6 6-6', 'chevron-right': 'M9 18l6-6-6-6',
  phone: 'M22 16.9v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07A19.5 19.5 0 013.17 10.8 19.8 19.8 0 01.11 2.14 2 2 0 012.1 0h3a2 2 0 012 1.72c.13 1 .37 1.98.72 2.92a2 2 0 01-.45 2.11L6.1 8.02a16 16 0 006.88 6.88l1.27-1.27a2 2 0 012.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0122 16.9Z',
  mail: 'M4 4h16v16H4zM22 6l-10 7L2 6',
  'plus-circle': 'M12 21a9 9 0 100-18 9 9 0 000 18M12 8v8M8 12h8',
  pencil: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4Z',
  'alert-circle': 'M12 21a9 9 0 100-18 9 9 0 000 18M12 8v4M12 16h.01',
  'check-circle-2': 'M12 21a9 9 0 100-18 9 9 0 000 18M9 12l2 2 4-5',
  printer: 'M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z',
  download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
};
export function Icon({ n, s }) {
  return <svg className={`i${s ? ' s' : ''}`} viewBox="0 0 24 24"><path d={PATHS[n] || PATHS.doc} /></svg>;
}

const TONE = {
  // admission
  Requested: 'pending', 'Pending Bed Assignment': 'bs-o', 'Bed Assigned': 'confirmed', Admitted: 'checkedin', Rejected: 'noshow', Fulfilled: 'checkedin', Discharged: 'cancelled', 'Discharge ordered': 'bs-o', Cancelled: 'cancelled',
  // beds
  Available: 'completed', Occupied: 'confirmed', Reserved: 'rescheduled', Maintenance: 'cancelled', Cleaning: 'pending',
  // generic
  Active: 'checkedin', Inactive: 'cancelled', 'On hold': 'pending', 'On Hold': 'pending', Completed: 'completed', Discontinued: 'cancelled', Superseded: 'cancelled',
  Pending: 'pending', 'In Progress': 'confirmed', Overdue: 'noshow', Ended: 'cancelled',
  New: 'noshow', Acknowledged: 'pending', 'Under Review': 'confirmed', Resolved: 'completed',
  Scheduled: 'confirmed', 'Result Available': 'checkedin', Confirmed: 'confirmed', 'Checked in': 'checkedin', 'No show': 'noshow', Rescheduled: 'rescheduled',
  'In progress': 'confirmed', 'Under review': 'confirmed', 'Not given': 'cancelled', 'Not done': 'cancelled',
  Given: 'completed', 'Not Given': 'cancelled', Refused: 'bs-o', Held: 'rescheduled', Delayed: 'pending',
  Urgent: 'noshow', Routine: 'cancelled', Normal: 'cancelled', Low: 'cancelled', Elective: 'confirmed', High: 'bs-o', Critical: 'noshow',
};
export const Badge = ({ s, children }) => <span className={`bd ${TONE[s] || 'cancelled'}`}>{children || s}</span>;

export function Stat({ label, value, icon = 'grid', tone = '', note }) {
  return (
    <div className="card stat">
      <div className="lb"><span className={`ic ${tone}`}><Icon n={icon} s /></span>{label}</div>
      <div className="v">{value}</div>
      {note && <div className="sub sm">{note}</div>}
    </div>
  );
}

// escape: the Escape key closes it, and focus goes into it and afterwards back to what opened it. For dialogs without typed text.
export function Modal({ title, sub, onClose, children, footer, size = '', escape = false }) {
  const box = useRef(null); const heading = useId();
  useEffect(() => { if (!escape) return undefined; const opener = document.activeElement; box.current.focus(); return () => opener?.focus?.(); }, [escape]);
  useEffect(() => { if (!escape) return undefined; const key = e => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [escape, onClose]);
  return (
    <div className="ov" onClick={e => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`modal ${size}`} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1}>
        <div className="mh"><div><div id={heading} className="h2">{title}</div>{sub && <div className="sub sm">{sub}</div>}</div>
          <button className="ib sm" onClick={onClose} aria-label="Close"><Icon n="x" s /></button></div>
        <div className="mb">{children}</div>
        {footer && <div className="mf">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, body, confirmLabel = 'Confirm', danger, onCancel, onConfirm }) {
  return (
    <Modal title={title} onClose={onCancel} size="narrow"
      footer={<><button className="btn" onClick={onCancel}>Cancel</button><button className={`btn ${danger ? 'dd' : 'p'}`} onClick={onConfirm}>{confirmLabel}</button></>}>
      <div className="sub">{body}</div>
    </Modal>
  );
}

// Ties the label to its input, so a click on the label or a screen reader finds the input.
export function Field({ label, req, error, children, full, hint }) {
  const id = useId(); const isInput = isValidElement(children) && ['input', 'select', 'textarea'].includes(children.type);
  return (
    <div className={`f${error ? ' err' : ''}${full ? ' full' : ''}`}>
      <label htmlFor={isInput ? id : undefined}>{label}{req && <span className="req"> *</span>}</label>
      {isInput ? cloneElement(children, { id }) : children}
      {error ? <span className="em">⚠ {error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Empty({ icon = 'doc', title, body, action }) {
  return <div className="empty"><div className="eic"><Icon n={icon} l /></div><div className="h3">{title}</div>{body && <div className="sub sm" style={{ maxWidth: 380 }}>{body}</div>}{action}</div>;
}

export const LoadError = ({ error, retry }) => <Empty icon="alert" title="This did not load" body={error.message} action={<button className="btn" onClick={() => retry()}>Try again</button>} />;

export const NotFoundOr = ({ error, retry, title }) => (error.status === 404 || error.status === 400 ? <Empty title={title} /> : <LoadError error={error} retry={retry} />);

// Shows children(data) once a query has data, and until then that it is loading or why it failed.
export function Loaded({ query: { data, error, refetch }, children }) {
  if (data) return children(data);
  return error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading…</div>;
}

// Under a list that the backend sends in pages.
export function Pager({ data, onPage }) {
  const { page, size, totalItems, totalPages } = data; const from = page * size + 1;
  return <div className="row pager"><span className="sub sm">{from}–{Math.min(from + size - 1, totalItems)} of {totalItems}</span><span className="sp" />
    {totalPages > 1 && <><button className="btn sm" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button><button className="btn sm" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>Next</button></>}</div>;
}

export function Tabs({ tabs, value, onChange }) {
  return <div className="tabs">{tabs.map(t => <button key={t} className={`tab${value === t ? ' on' : ''}`} onClick={() => onChange(t)}>{t}</button>)}</div>;
}
export function Seg({ items, value, onChange }) {
  return <div className="stab">{items.map(t => <a key={t} role="button" tabIndex={0} aria-pressed={value === t} className={value === t ? 'on' : ''} onClick={() => onChange(t)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange(t); } }}>{t}</a>)}</div>;
}

// Labels with their value below. cols: how many side by side.
export const Details = ({ of, cols = '' }) => <dl className={`kv ${cols}`}>{of.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>;

export function Card({ title, actions, children, pad = true, sub }) {
  return (
    <div className="card">
      {(title || actions) && <div className="ch"><div><div className="h2">{title}</div>{sub && <div className="sub sm">{sub}</div>}</div><div className="row">{actions}</div></div>}
      {pad ? <div className="cp">{children}</div> : children}
    </div>
  );
}

export function PageHead({ title, sub, children, role }) {
  return <div className="ph"><div className="col" style={{ gap: 4 }}>{role && <span className="role">{role}</span>}<h1 className="h1">{title}</h1>{sub && <p className="sub">{sub}</p>}</div><div className="row">{children}</div></div>;
}

export function useForm(init) {
  const [v, setV] = useState(init);
  const [err, setErr] = useState({});
  const set = k => e => setV(s => ({ ...s, [k]: e?.target ? e.target.value : e }));
  return { v, setV, set, err, setErr };
}

// The ⋮ button of a table row. items: [label, action, danger]. The list is drawn on top of the page, so the table and its rows do not cut it off.
export function RowMenu({ label, items }) {
  const [at, setAt] = useState(null); const button = useRef(); const list = useRef();
  useEffect(() => {
    if (!at) return undefined;
    list.current.querySelector('button')?.focus();
    const close = e => { if (!list.current?.contains(e.target) && !button.current?.contains(e.target)) setAt(null); };
    const key = e => { if (e.key === 'Escape') { setAt(null); button.current?.focus(); } };
    const gone = () => setAt(null);
    document.addEventListener('mousedown', close); document.addEventListener('keydown', key); window.addEventListener('scroll', gone, true); window.addEventListener('resize', gone);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); window.removeEventListener('scroll', gone, true); window.removeEventListener('resize', gone); };
  }, [at]);
  if (!items.length) return null;
  const open = () => { const r = button.current.getBoundingClientRect(); const height = items.length * 40 + 12; setAt({ right: Math.max(8, document.documentElement.clientWidth - r.right), top: r.bottom + height > window.innerHeight ? r.top - height - 4 : r.bottom + 4 }); };
  return (
    <span onClick={e => e.stopPropagation()}>
      <button ref={button} className="ib sm" aria-label={label} aria-haspopup="true" aria-expanded={Boolean(at)} onClick={() => (at ? setAt(null) : open())}><Icon n="dots" /></button>
      {at && createPortal(<div ref={list} className="rmenu" style={at}>{items.map(([text, act, danger]) => <button key={text} className={danger ? 'd' : ''} onClick={() => { setAt(null); button.current.focus(); act(); }}>{text}</button>)}</div>, document.body)}
    </span>
  );
}

// The heading of a table's ⋮ column.
export const ActHead = () => <th className="act">Actions</th>;

// A person's photo, or their initials without one or when it does not load. onOpen makes the photo a button, but never the initials.
export function Avatar({ name, tone = '', src, onOpen }) {
  const [broken, setBroken] = useState(null);
  if (src && broken !== src) {
    const img = <img src={src} alt="" onError={() => setBroken(src)} />;
    return onOpen ? <button type="button" className={`av ${tone} pic`} aria-label={`View photo of ${name}`} onClick={onOpen}>{img}</button> : <span className={`av ${tone} pic`}>{img}</span>;
  }
  return <span className={`av ${tone}`}>{name.replace(/^Dr\. /, '').split(/[ ,]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')}</span>;
}
