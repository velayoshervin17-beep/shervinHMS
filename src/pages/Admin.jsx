import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { fullDate, readable, roleName } from '../format';
import { EMPLOYMENT_STATUS, SPECIALTIES, withSaved } from '../options';
import { PERMISSION_GROUPS } from '../permissions';
import { useAuditLogs, useChange, useDebounced, useDepartments, useEmployees, useRecord, useRoleOptions, useUsers } from '../queries';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import Documents from '../components/Documents';
import FormModal from '../components/FormModal';
import ProfilePhoto from '../components/ProfilePhoto';
import { Avatar, Badge, Card, Confirm, Empty, Icon, LoadError, Loaded, Modal, NotFoundOr, PageHead, Pager, RowMenu, Seg, ActHead } from '../ui';

const SUPER_ADMIN = 'SUPER_ADMIN';
const statusOf = u => (u.active ? 'Active' : 'Inactive');
const Details = ({ rows }) => <dl className="kv">{rows.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x || '—'}</dd></div>)}</dl>;

// ---------- user accounts ----------
const STATUS = { All: '', Active: 'true', Inactive: 'false' };
const NOBODY = 'NO_ROLE';

// What can be done to an account: activate or deactivate it, and reset its password.
// Nobody changes their own account here, and only a super admin changes a super admin's account.
function useAccountActions() {
  const { user, can } = useAuth(); const { toast } = useStore(); const [ask, setAsk] = useState(null); const [error, setError] = useState('');
  const change = useChange({ onError: e => setError(e.message) });
  const send = (request, title, name) => { setAsk(null); setError(''); change.mutate(request, { onSuccess: () => toast(title, name) }); };
  const itemsFor = u => (can('USER_ACCOUNTS', 'MANAGE') && u.id !== user.userId && (u.role !== SUPER_ADMIN || user.role.name === SUPER_ADMIN)
    ? [['Reset password', () => setAsk({ u, reset: true })], [u.active ? 'Deactivate' : 'Activate', () => setAsk({ u }), u.active]] : []);
  const u = ask?.u;
  const dialog = <>
    {error && <div className="al bad" role="alert">{error}</div>}
    {ask?.reset && <Confirm title={`Reset the password of ${u.displayName}?`} confirmLabel="Reset password" body="They are signed out, and their password goes back to the default one. They choose a new one at their next sign-in." onCancel={() => setAsk(null)}
      onConfirm={() => send({ path: API.USERS.RESET_PASSWORD(u.id) }, 'Password reset to the default', u.displayName)} />}
    {ask && !ask.reset && <Confirm title={`${u.active ? 'Deactivate' : 'Activate'} ${u.displayName}?`} danger={u.active} confirmLabel={u.active ? 'Deactivate' : 'Activate'} onCancel={() => setAsk(null)}
      body={u.active ? 'They are signed out and cannot sign in again until the account is activated. A doctor or nurse is no longer offered for new patients and appointments. Their records stay in the system.' : 'They will be able to sign in again.'}
      onConfirm={() => send({ path: API.USERS.STATUS(u.id), method: 'PATCH', body: { active: !u.active } }, u.active ? 'Account deactivated' : 'Account activated', u.displayName)} />}
  </>;
  return { itemsFor, dialog };
}

const RoleSelect = ({ value, onChange }) => { const roles = useRoleOptions(); return <select className="in" aria-label="Role" value={value} onChange={onChange}><option value="">All roles</option>{roles.data?.map(r => <option key={r.id} value={r.id}>{roleName(r.name)}</option>)}</select>; };

export function Users() {
  const { user } = useAuth(); const nav = useNavigate(); const { itemsFor, dialog } = useAccountActions();
  const [q, setQ] = useState(''); const [roleId, setRoleId] = useState(''); const [status, setStatus] = useState('All'); const [page, setPage] = useState(0); const [create, setCreate] = useState(false);
  const query = useUsers({ q: useDebounced(q.trim()), roleId, active: STATUS[status], page, size: 25 });
  const pick = set => e => { set(e.target.value); setPage(0); };
  return (
    <>
      <PageHead title="User accounts" sub="Who can sign in">{user.role.name === SUPER_ADMIN && <button className="btn p" onClick={() => setCreate(true)}><Icon n="plus" s />Create user</button>}</PageHead>
      {dialog}
      <Card pad={false}>
        <div className="flt"><Seg items={Object.keys(STATUS)} value={status} onChange={x => { setStatus(x); setPage(0); }} /><div className="search"><Icon n="search" s /><input aria-label="Search users" placeholder="Search name or email" value={q} onChange={pick(setQ)} /></div>
          <RoleSelect value={roleId} onChange={pick(setRoleId)} /></div>
        <Loaded query={query}>{data => (data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><ActHead /></tr></thead><tbody>
          {data.items.map(u => <tr key={u.id} className="clk" onClick={() => nav(`/admin/users/${u.id}`)}><td><div className="row"><Avatar name={u.displayName} src={u.photoUrl} /><Link className="nm" to={`/admin/users/${u.id}`} onClick={e => e.stopPropagation()}>{u.displayName}</Link></div></td>
            <td>{u.email}</td><td>{roleName(u.role)}</td><td><Badge s={statusOf(u)} /></td><td>{fullDateTime(u.lastLoginAt)}</td><td className="act"><RowMenu label={`Actions for ${u.displayName}`} items={[['View record', () => nav(`/admin/users/${u.id}`)], ...itemsFor(u)]} /></td></tr>)}
        </tbody></table></div><Pager data={data} onPage={setPage} /></> : <Empty icon="users" title="No users found" body="Try another name, role or status." />)}</Loaded>
      </Card>
      {create && <FormModal title="Create user account" sub="They sign in with the default password and then choose their own. Choose their role under Employees afterwards." saveLabel="Create user" done="User created" onClose={() => setCreate(false)} onSaved={u => nav(`/admin/users/${u.id}`)}
        fields={[...NAME, { k: 'email', label: 'Email', type: 'email', req: true, full: true, maxLength: 150, autoComplete: 'off', hint: 'Used to sign in' }]} toRequest={body => ({ path: API.USERS.LIST, body })} />}
    </>
  );
}

export function UserAccount() {
  const { id } = useParams(); const { user, can } = useAuth(); const { itemsFor, dialog } = useAccountActions(); const query = useRecord(['users', id], API.USERS.DETAIL(id));
  if (query.error && !query.data) return <NotFoundOr error={query.error} retry={query.refetch} title="User not found" />;
  return <Loaded query={query}>{u => (
    <>
      <PageHead title={u.displayName} sub={u.email}>{itemsFor(u).map(([text, act, danger]) => <button key={text} className={`btn${danger ? ' d' : ''}`} onClick={act}>{text}</button>)}</PageHead>
      {dialog}
      {u.role === SUPER_ADMIN && user.role.name !== SUPER_ADMIN && <div className="al info" role="note">Only a super admin can change this account.</div>}
      {u.role === NOBODY && <div className="al info" role="note">This person can sign in but cannot open any module yet. {can('EMPLOYEES') && <Link to={`/admin/employees?q=${encodeURIComponent(u.displayName.split(' ')[0])}`}>Choose their role under Employees</Link>}</div>}
      <Card title="Account"><Details rows={[['Status', <Badge key="s" s={statusOf(u)} />], ['Role', roleName(u.role)], ['Email', u.email], ['Last sign-in', fullDateTime(u.lastLoginAt)], ['Created', fullDateTime(u.createdAt)]]} /></Card>
    </>
  )}</Loaded>;
}

// ---------- employees ----------
const NAME = [{ k: 'firstName', label: 'First name', req: true, maxLength: 100 }, { k: 'lastName', label: 'Last name', req: true, maxLength: 100 }, { k: 'middleName', label: 'Middle name', maxLength: 100 }, { k: 'suffix', label: 'Suffix', maxLength: 30, placeholder: 'Jr., Sr., III' }];

// Only a super admin changes a super admin's record.
function useCanEditEmployee() {
  const { user, can } = useAuth();
  return e => can('EMPLOYEES', 'WRITE') && (e.roleName !== SUPER_ADMIN || user.role.name === SUPER_ADMIN);
}

// The profile that goes with the role of a doctor or nurse. Other roles have none.
const PROFILES = {
  DOCTOR: { name: 'doctor profile', path: API.EMPLOYEES.DOCTOR_PROFILE, of: e => e.doctor },
  NURSE: { name: 'nurse profile', path: API.EMPLOYEES.NURSE_PROFILE, of: e => e.nurse },
};

export function Employees() {
  const { can } = useAuth(); const nav = useNavigate(); const canEdit = useCanEditEmployee(); const [sp] = useSearchParams(); const [create, setCreate] = useState(null);
  const [q, setQ] = useState(sp.get('q') || ''); const [roleId, setRoleId] = useState(''); const [page, setPage] = useState(0);
  const query = useEmployees({ q: useDebounced(q.trim()), roleId, page, size: 25 }); const pick = set => e => { set(e.target.value); setPage(0); };
  const actions = e => { const kind = PROFILES[e.roleName]; return [['View record', () => nav(`/admin/employees/${e.id}`)], ...(kind && !kind.of(e) && canEdit(e) && can('EMPLOYEES', 'WRITE') ? [[`Create ${kind.name}`, () => setCreate(e)]] : [])]; };
  return (
    <>
      <PageHead title="Employees" sub="Hospital staff records. A new employee is added by creating their user account." />
      <Card pad={false}>
        <div className="flt"><div className="search"><Icon n="search" s /><input aria-label="Search employees" placeholder="Search name or employee no." value={q} onChange={pick(setQ)} /></div><RoleSelect value={roleId} onChange={pick(setRoleId)} /></div>
        <Loaded query={query}>{data => (data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Employee no.</th><th>Name</th><th>Position</th><th>Department</th><th>Role</th><th>Status</th><ActHead /></tr></thead><tbody>
          {data.items.map(e => <tr key={e.id} className="clk" onClick={() => nav(`/admin/employees/${e.id}`)}><td className="ref">{e.employeeNo || '—'}</td><td><div className="row"><Avatar name={e.displayName} src={e.photoUrl} /><Link className="nm" to={`/admin/employees/${e.id}`} onClick={x => x.stopPropagation()}>{e.displayName}</Link></div></td><td>{e.positionTitle || '—'}</td><td>{e.department || '—'}</td>
            <td>{roleName(e.roleName || NOBODY)}</td><td><Badge s={readable(e.employmentStatus)} /></td><td className="act"><RowMenu label={`Actions for ${e.displayName}`} items={actions(e)} /></td></tr>)}
        </tbody></table></div><Pager data={data} onPage={setPage} /></> : <Empty icon="users" title="No employees found" body="Try another name or role." />)}</Loaded>
      </Card>
      {create && <ProfileForm e={create} onClose={() => setCreate(null)} />}
    </>
  );
}

export function EmployeeRecord() {
  const { id } = useParams(); const { can } = useAuth(); const canEdit = useCanEditEmployee(); const [open, setOpen] = useState('');
  const query = useRecord(['employees', id], API.EMPLOYEES.DETAIL(id));
  if (query.error && !query.data) return <NotFoundOr error={query.error} retry={query.refetch} title="Employee not found" />;
  return <Loaded query={query}>{e => {
    const kind = PROFILES[e.roleName]; const profile = kind?.of(e); const edits = canEdit(e); const who = [e.displayName, e.employeeNo].filter(Boolean).join(' · '); const close = () => setOpen('');
    const editProfile = edits && (profile || can('EMPLOYEES', 'WRITE')) && <button className="btn sm" onClick={() => setOpen('profile')}>{profile ? 'Edit profile' : `Create ${kind?.name}`}</button>;
    return (
      <>
        <div className="card"><div className="cp pbar"><ProfilePhoto name={e.displayName} sub={who} src={e.photoUrl} owner={{ employeeId: e.id }} canEdit={edits} note="This photo replaces the initials across HMS. Anyone with its address can see it." />
          <div><h1 className="h1">{e.displayName}</h1><div className="sub">{[e.employeeNo, e.positionTitle, e.department].filter(Boolean).join(' · ')}</div></div><span className="sp" />{edits && <button className="btn p" onClick={() => setOpen('edit')}>Edit</button>}</div></div>
        <Card title="Employee record"><Details rows={[['Employee number', e.employeeNo], ['Employment status', <Badge key="s" s={readable(e.employmentStatus)} />], ['Role', roleName(e.roleName || NOBODY)], ['Position', e.positionTitle], ['Department', e.department], ['Date hired', fullDate(e.hiredAt)], ['Email', e.email], ['Phone', e.phone]]} /></Card>
        {kind && <Card title={e.roleName === 'DOCTOR' ? 'Doctor profile' : 'Nurse profile'} actions={editProfile}>{profile
          ? <Details rows={[...(e.roleName === 'DOCTOR' ? [['Specialty', profile.specialty]] : []), ['License number', profile.licenseNo], ...(e.roleName === 'DOCTOR' ? [['PRC number', profile.prcNo], ['Clinic room', profile.room]] : [])]} />
          : <Empty icon={e.roleName === 'DOCTOR' ? 'steth' : 'nurse'} title={`No ${kind.name} yet`} body={e.roleName === 'DOCTOR' ? 'They cannot be chosen for patients or appointments until it is created.' : 'They cannot be assigned to patients until it is created.'} />}</Card>}
        <Documents owner={{ employeeId: e.id }} who={who} canWrite={edits} />
        {open === 'edit' && <EmployeeForm e={e} onClose={close} />}
        {open === 'profile' && <ProfileForm e={e} onClose={close} />}
      </>
    );
  }}</Loaded>;
}

// Shows a dialog once the lists it needs are here.
const lists = (title, onClose, queries) => (queries.some(q => !q.data) ? <Modal title={title} onClose={onClose}>{queries.some(q => q.error) ? <LoadError error={queries.find(q => q.error).error} retry={() => queries.forEach(q => q.refetch())} /> : <div className="loading">Loading…</div>}</Modal> : null);

// The employee record and role. The doctor or nurse profile has its own dialog.
function EmployeeForm({ e, onClose }) {
  const { user, can } = useAuth(); const roles = useRoleOptions(); const departments = useDepartments();
  const waiting = lists('Edit employee', onClose, [roles, departments]); if (waiting) return waiting;
  const own = e.id === user.employeeId; const noRole = !e.roleName || e.roleName === NOBODY; const roleOf = v => roles.data.find(r => r.id === Number(v.roleId))?.name;
  const initial = { ...Object.fromEntries(['firstName', 'lastName', 'middleName', 'suffix', 'phone', 'positionTitle', 'hiredAt', 'employmentStatus', 'employeeNo', 'email'].map(k => [k, e[k]])),
    departmentId: e.departmentId, roleId: noRole ? '' : e.roleId };
  const choices = roles.data.filter(r => r.name !== NOBODY && (r.name !== SUPER_ADMIN || user.role.name === SUPER_ADMIN));
  const fields = [
    { k: 'employeeNo', label: 'Employee number', disabled: true, hint: 'Generated by the system' }, { k: 'email', label: 'Email', disabled: true, hint: 'Used to sign in' }, ...NAME,
    { k: 'phone', label: 'Phone', type: 'tel', maxLength: 30 }, { k: 'positionTitle', label: 'Position', maxLength: 100, placeholder: 'Staff nurse, Consultant' },
    { k: 'departmentId', label: 'Department', options: departments.data.map(d => [d.id, d.name]) }, { k: 'hiredAt', label: 'Date hired', type: 'date' },
    { k: 'employmentStatus', label: 'Employment status', req: true, options: withSaved(EMPLOYMENT_STATUS, e.employmentStatus) },
    { k: 'roleId', label: 'Role', disabled: own || !can('EMPLOYEES', 'MANAGE'), hint: own ? 'You cannot change your own role' : 'Decides what they can open in the system', options: choices.map(r => [r.id, readable(r.name)]) },
  ];
  const note = v => {
    const role = roleOf(v); if (!role || role === e.roleName) return null; const next = PROFILES[role]; const old = PROFILES[e.roleName];
    return <>{next && !next.of(e) && <div className="al info">After saving, create their {next.name}.</div>}{old?.of(e) && <div className="al info">Their {old.name} is kept but switched off. It comes back if you choose {readable(e.roleName)} again.</div>}</>;
  };
  return <FormModal title="Edit employee" sub={e.displayName} done="Employee saved" onClose={onClose} initial={initial} fields={fields} note={note} toRequest={({ employeeNo: _no, email: _email, ...body }) => ({ path: API.EMPLOYEES.DETAIL(e.id), method: 'PUT', body })} />;
}

// Creates or edits the doctor or nurse profile that goes with the employee's role.
function ProfileForm({ e, onClose }) {
  const kind = PROFILES[e.roleName]; const profile = kind.of(e); const title = `${profile ? 'Edit' : 'Create'} ${kind.name}`;
  const license = { k: 'licenseNo', label: 'License number', req: true, maxLength: 80 };
  const fields = e.roleName === 'DOCTOR' ? [{ k: 'specialty', label: 'Specialty', req: true, options: withSaved(SPECIALTIES, profile?.specialty) }, license, { k: 'prcNo', label: 'PRC number', maxLength: 80 }, { k: 'room', label: 'Clinic room', maxLength: 50 }] : [license];
  const initial = Object.fromEntries(fields.map(f => [f.k, profile?.[f.k]]));
  return <FormModal title={title} sub={e.displayName} saveLabel={profile ? 'Save' : 'Create profile'} done={profile ? 'Profile saved' : 'Profile created'} onClose={onClose} initial={initial} fields={fields} toRequest={body => ({ path: kind.path(e.id), method: profile ? 'PUT' : 'POST', body })} />;
}

// ---------- roles and permissions ----------
const has = (p, action) => Boolean(p.enabled && p.actions[action]);
const LEVELS = ['Off', 'Read', 'Write'];
const levelOf = p => (has(p, 'WRITE') ? 2 : has(p, 'VIEW') ? 1 : 0);

// The same permission at another level, with the special action on or off. Write and the special action include Read.
// One that does nothing in the module is not on the card, so it keeps its saved value.
function withAccess(p, info, saved, level, special) {
  const actions = { VIEW: level > 0, WRITE: level > 0 && (info.write ? level === 2 : has(saved, 'WRITE')), MANAGE: level > 0 && (info.special ? special : has(saved, 'MANAGE')) };
  return { ...p, enabled: level > 0, actions };
}

export function Roles() {
  const { can, user, refresh } = useAuth(); const { toast } = useStore(); const query = useRecord(['roles'], API.ROLES.LIST);
  const [selected, setSelected] = useState(null); const [drafts, setDrafts] = useState({}); // role ID; unsaved changes by role ID
  const save = useChange({
    onSuccess: r => { setDrafts(({ [r.id]: _saved, ...rest }) => rest); toast('Permissions saved', readable(r.name)); if (r.id === user.role.id) refresh(); },
  });
  return (
    <>
      <PageHead title="Roles & permissions" sub="Choose a role, then turn on what it may do in each module." />
      <Loaded query={query}>{roles => {
        const role = roles.find(r => r.id === selected) || roles.find(r => r.name !== SUPER_ADMIN) || roles[0]; const locked = role.name === SUPER_ADMIN;
        const editable = !locked && can('ROLES_PERMISSIONS', 'MANAGE') && !save.isPending; const rows = drafts[role.id] || role.permissions;
        const saved = module => role.permissions.find(p => p.module === module);
        const isChanged = p => ['VIEW', 'WRITE', 'MANAGE'].some(action => has(saved(p.module), action) !== has(p, action));
        const changed = rows.filter(isChanged);
        const update = next => setDrafts({ ...drafts, [role.id]: rows.map(r => (r.module === next.module ? next : r)) });
        const submit = () => save.mutate({ path: API.ROLES.PERMISSIONS(role.id), method: 'PUT', body: { permissions: changed.map(({ module, enabled, actions }) => ({ module, enabled, actions })) } });
        const status = locked ? 'A super admin can always do everything. This cannot be changed.' : changed.length ? `${changed.length} ${changed.length === 1 ? 'module' : 'modules'} changed, not saved yet` : 'Write includes Read.';
        return <>
          <div className="rolepick" role="group" aria-label="Role">{roles.map(r => <button type="button" key={r.id} aria-pressed={r.id === role.id} onClick={() => { save.reset(); setSelected(r.id); }}>{readable(r.name)}</button>)}</div>
          <div className="permbar"><div><h2 className="h2">{readable(role.name)}</h2><div className="sub sm" role="status">{status}</div></div>
            {editable && changed.length > 0 && <div className="row"><button className="btn" onClick={() => setDrafts({ ...drafts, [role.id]: undefined })}>Undo changes</button><button className="btn p" onClick={submit}>Save changes</button></div>}
            {save.error && <div className="al bad" role="alert">{save.error.message}</div>}</div>
          {PERMISSION_GROUPS.map(([name, modules]) => <section key={name} className="permgroup" aria-label={name}><h2 className="h2">{name}</h2><div className="permcards">
            {Object.entries(modules).map(([module, info]) => { const p = rows.find(r => r.module === module); return p && <PermissionCard key={module} p={p} info={info} changed={isChanged(p)} editable={editable} onChange={(level, special) => update(withAccess(p, info, saved(module), level, special))} />; })}
          </div></section>)}
        </>;
      }}</Loaded>
    </>
  );
}

// One module: Off, Read or Write, and an on/off switch for its special action.
function PermissionCard({ p, info, changed, editable, onChange }) {
  const level = levelOf(p); const special = has(p, 'MANAGE'); const least = info.specialNeedsWrite ? 2 : 1; // the level the special action needs
  const texts = [['Read', info.read, 1], ['Write', info.write, 2]].filter(([, text]) => text);
  return (
    <article className={`permcard ${changed ? 'edited' : ''}`}>
      <div className="permtitle"><h3>{info.label}</h3>{changed && <span>Changed</span>}</div>
      {info.read && <div className="permlevel" role="group" aria-label={`${info.label} access`}>
        {LEVELS.map((name, i) => (i < 2 || info.write) && <button type="button" key={name} aria-pressed={(info.write ? level : Math.min(level, 1)) === i} disabled={!editable} onClick={() => onChange(i, special && i >= least)}>{name}</button>)}
      </div>}
      {texts.map(([name, text, needed]) => <div key={name} className={`permtext ${level >= needed ? '' : 'sub'}`}><b>{name}</b><span>{text}</span></div>)}
      {info.special && <button type="button" className="permspecial" role="switch" aria-checked={special} aria-label={`${info.label}, ${info.special[0]}. ${info.special[1]}`} disabled={!editable} onClick={() => onChange(special ? level : Math.max(level, least), !special)}>
        <span><small>Special action</small><b>{info.special[0]}</b><span className="sub">{info.special[1]}</span></span><i aria-hidden="true" /></button>}
      {info.note && <p className="sub">{info.note}</p>}
    </article>
  );
}

// ---------- audit logs ----------
const RESULTS = { SUCCESS: 'Done', FAILED: 'Failed', DENIED: 'Denied' };
const Result = ({ s }) => <span className={`bd ${s === 'SUCCESS' ? 'completed' : 'noshow'}`}>{RESULTS[s] || s}</span>;

export function AuditLogs() {
  const modules = useRecord(['audit-modules'], API.AUDIT_LOGS.MODULES);
  const [f, setF] = useState({ q: '', module: '', status: '', from: '', to: '' }); const [page, setPage] = useState(0); const [open, setOpen] = useState(null);
  const query = useAuditLogs({ ...f, q: useDebounced(f.q.trim()), page, size: 50 });
  const set = k => e => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  return (
    <>
      <PageHead title="Audit logs" sub="Who did what, and when" />
      <Card pad={false}>
        <div className="flt"><div className="search"><Icon n="search" s /><input aria-label="Search audit logs" placeholder="Search user or description" value={f.q} onChange={set('q')} /></div>
          <select className="in" aria-label="Module" value={f.module} onChange={set('module')}><option value="">All modules</option>{modules.data?.map(m => <option key={m} value={m}>{readable(m)}</option>)}</select>
          <select className="in" aria-label="Result" value={f.status} onChange={set('status')}><option value="">All results</option>{Object.entries(RESULTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <label className="row sub sm">From<input type="date" className="in" max={f.to || undefined} value={f.from} onChange={set('from')} /></label>
          <label className="row sub sm">To<input type="date" className="in" min={f.from || undefined} value={f.to} onChange={set('to')} /></label></div>
        <Loaded query={query}>{data => (data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Date and time</th><th>User</th><th>Module</th><th>Action</th><th>Details</th><th>Result</th></tr></thead><tbody>
          {data.items.map(l => <tr key={l.id} className="clk" onClick={() => setOpen(l)}><td>{fullDateTime(l.createdAt)}</td><td className="nm">{l.username}</td><td>{readable(l.module)}</td><td><button type="button" className="lnk">{readable(l.action)}</button></td><td className="wrap-t">{l.description}</td><td><Result s={l.status} /></td></tr>)}
        </tbody></table></div><Pager data={data} onPage={setPage} /></> : <Empty icon="log" title="Nothing recorded here" body="Try another search, module or date." />)}</Loaded>
      </Card>
      {open && <AuditDialog log={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// { a: { b: 1 } } → { 'a · b': 1 }
const flat = (value, name = '') => Object.entries(value || {}).reduce((all, [k, v]) => {
  const key = name ? `${name} · ${k}` : k;
  return { ...all, ...(v && typeof v === 'object' && !Array.isArray(v) ? flat(v, key) : { [key]: v }) };
}, {});
const shown = v => (v == null || v === '' ? '—' : Array.isArray(v) ? v.map(x => (typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : String(v));

function AuditDialog({ log: l, onClose }) {
  const before = flat(l.oldValues); const after = flat(l.newValues); const hasBefore = Object.keys(before).length > 0;
  const changes = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => shown(before[k]) !== shown(after[k]));
  return (
    <Modal title={readable(l.action)} sub={l.description} size="lg" onClose={onClose}>
      <Details rows={[['User', l.username], ['Date and time', fullDateTime(l.createdAt)], ['Module', readable(l.module)], ['Result', <Result key="r" s={l.status} />], ['Record', l.entityType && `${readable(l.entityType)}${l.entityId ? ` ${l.entityId}` : ''}`], ['Address', l.ipAddress]]} />
      {changes.length > 0 && <div className="tw"><table className="tbl"><thead><tr><th>Value</th>{hasBefore && <th>Before</th>}<th>{hasBefore ? 'After' : 'Saved'}</th></tr></thead><tbody>
        {changes.map(k => <tr key={k}><td className="nm">{k}</td>{hasBefore && <td className="wrap-t">{shown(before[k])}</td>}<td className="wrap-t">{shown(after[k])}</td></tr>)}
      </tbody></table></div>}
    </Modal>
  );
}
