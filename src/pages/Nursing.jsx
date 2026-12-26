import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { SHIFT_HOURS, SHIFTS } from '../options';
import { bedLabel, dayOfStay, fullDate, longDate, shiftHours, shiftName, shiftNow, shortDay, todayInput, weekdays } from '../format';
import { useAdmissions, useChange, useNurseBoard, useRecord, useWardOptions, withQuery } from '../queries';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import { Badge, Card, Confirm, Empty, LoadError, Loaded, Modal, PageHead, Pager, Seg, Stat, ActHead, RowMenu } from '../ui';
import AssignNurse from '../components/AssignNurse';
import { TaskTable } from './inpatient/Care';

function AssignmentHistory({ patient, onClose }) {
  const { data, error, refetch } = useRecord(['admission', String(patient.admissionId), 'nurses'], `${API.ADMISSIONS.NURSES(patient.admissionId)}?includeEnded=true`);
  return <Modal title="Nurse assignment history" sub={patient.patient} onClose={onClose} size="lg">{!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading…</div>) : data.length
    ? <div className="tw"><table className="tbl"><thead><tr><th>Nurse</th><th>Shift</th><th>Assigned</th><th>Ended</th><th>Assigned by</th><th>Status</th></tr></thead><tbody>{data.map(n => <tr key={n.id}><td className="nm">{n.nurse}</td><td>{n.shift ? shiftName(n.shift) : 'Every shift'}</td><td>{fullDateTime(n.assignedAt)}</td><td>{fullDateTime(n.endedAt)}</td><td>{n.assignedBy}</td><td><Badge s={n.active ? 'Active' : 'Ended'} /></td></tr>)}</tbody></table></div>
    : <Empty title="No nurse has been assigned yet" />}</Modal>;
}

const NEEDS = 'Needs a nurse';
const nameWithDays = n => <div key={n.id}>{n.nurse} <span className="sub sm">{n.otherWard ? `Now in ${n.otherWard}` : n.days ? weekdays(n.days) || 'Not on this shift' : 'Every day'}{n.startsOn && n.startsOn > todayInput() && `, from ${fullDate(n.startsOn)}`}</span></div>;

// An assignment goes on until someone ends it, and counts only on the days the nurse works.
export function NurseAssignments() {
  const nav = useNavigate(); const { can } = useAuth(); const { toast } = useStore(); const wards = useWardOptions(); const now = shiftNow(); const edits = can('NURSE_ASSIGNMENTS', 'WRITE');
  const [f, setF] = useState({ wardId: '', date: now.date, shift: now.shift }); const [only, setOnly] = useState('All'); const [open, setOpen] = useState(null); const close = () => setOpen(null);
  const query = useNurseBoard(f); const end = useChange({ onSuccess: () => toast(open?.kind === 'end-cover' ? 'Cover ended' : 'Assignment ended'), onError: e => toast('Not ended', e.message, 'bad') });
  const day = f.date === now.date ? 'today' : `on ${shortDay(f.date)}`; const set = k => e => e.target.value !== '' || k === 'wardId' ? setF({ ...f, [k]: e.target.value }) : undefined;
  const items = p => [
    ['View record', () => nav(`/inpatients/${p.admissionId}`)],
    ...(edits ? [['Assign nurse', () => setOpen({ kind: 'assign', p })]] : []),
    ...(edits ? forShift(p).filter(n => !p.onDuty.some(d => d.assignmentId === n.id && !d.coverId)).map(n => [`${p.onDuty.some(d => d.assignmentId === n.id) ? 'Change' : 'Choose'} cover for ${n.nurse}`, () => setOpen({ kind: 'assign', p, standInFor: n })]) : []),
    ['Assignment history', () => setOpen({ kind: 'history', p })],
    ...(edits ? p.onDuty.filter(d => d.coverId).map(d => [`End cover: ${d.nurse}`, () => setOpen({ kind: 'end-cover', p, n: d }), true]) : []),
    ...(edits ? p.assignments.map(n => [`End assignment: ${n.nurse}${n.shift ? ` (${shiftName(n.shift)})` : ''}`, () => setOpen({ kind: 'end', p, n }), true]) : []),
  ];
  const forShift = p => p.assignments.filter(n => !SHIFTS.some(([k]) => k === n.shift) || n.shift === f.shift);
  return (
    <>
      <PageHead title="Nurse assignments" sub="A nurse keeps a patient on every shift they work, until the assignment ends or the patient is discharged.">{edits && <Link className="btn" to="/nursing/schedules">Nurse schedules</Link>}</PageHead>
      <Card pad={false}><div className="flt" style={{ borderBottom: 0 }}>
        <select className="in" aria-label="Ward" value={f.wardId} onChange={set('wardId')}><option value="">All wards</option>{wards.data?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <input type="date" className="in" aria-label="Date" value={f.date} onChange={set('date')} />
        <Seg items={SHIFTS.map(([, l]) => l)} value={shiftName(f.shift)} onChange={l => setF({ ...f, shift: SHIFTS.find(s => s[1] === l)[0] })} /><span className="sub sm">{SHIFT_HOURS[f.shift]}</span></div></Card>
      <Loaded query={query}>{({ nurses, patients }) => { const without = patients.filter(p => !p.onDuty.length); const later = patients.filter(p => p.daysWithoutNurse.some(d => d > f.date)); const list = only === 'All' ? patients : patients.filter(p => !p.onDuty.length || p.daysWithoutNurse.length);
        return <><div className="stats s4"><Stat label="Nurses on this shift" value={nurses.filter(n => n.status === 'WORKING' || n.patients.length).length} icon="nurse" /><Stat label="Patients" value={patients.length} icon="user" tone="g" />
          <Stat label={`Without a nurse ${day}`} value={without.length} icon={without.length ? 'alert' : 'check'} tone={without.length ? 'r' : 'g'} /><Stat label="Without a nurse later that week" value={later.length} icon="cal" tone="o" /></div>
        <Card title={`Patients on the ${shiftName(f.shift).toLowerCase()} shift`} pad={false} actions={<Seg items={['All', NEEDS]} value={only} onChange={setOnly} />}>
          {list.length ? <div className="tw"><table className="tbl"><thead><tr><th>Patient</th><th>Assigned nurses</th><th>{f.date === now.date ? 'Today' : shortDay(f.date)}</th><th>Days without a nurse</th><ActHead /></tr></thead><tbody>
            {list.map(p => <tr key={p.admissionId} className={p.onDuty.length ? '' : 'hl'}><td className="nm"><Link to={`/inpatients/${p.admissionId}`}>{p.patient}</Link><div className="sub sm">{bedLabel(p.location)}</div></td>
              <td>{forShift(p).length ? forShift(p).map(nameWithDays) : <span className="sub">None yet</span>}</td>
              <td>{p.onDuty.length ? p.onDuty.map(d => <div key={`${d.assignmentId}-${d.coverId}`}>{d.nurse}{d.coverId && <div className="sub sm">{d.coveringFor ? `Covering for ${d.coveringFor}` : 'This day only'}</div>}</div>) : <span className="bd noshow">No nurse</span>}</td>
              <td className="wrap-t">{p.daysWithoutNurse.length ? <span className="bd pending">{p.daysWithoutNurse.map(d => shortDay(d).slice(0, 3)).join(', ')}</span> : <span className="sub">None</span>}</td>
              <td className="act"><RowMenu label={`Actions for ${p.patient}`} items={items(p)} /></td></tr>)}
          </tbody></table></div> : patients.length ? <Empty icon="check" title="Every patient has a nurse this week" /> : <Empty icon="user" title="No admitted patients" />}
        </Card></>; }}</Loaded>
      {open?.kind === 'assign' && <AssignNurse patient={open.p} date={f.date} shift={f.shift} standInFor={open.standInFor} onClose={close} />}
      {open?.kind === 'history' && <AssignmentHistory patient={open.p} onClose={close} />}
      {open?.kind === 'end' && <Confirm title="End this assignment?" body={`${open.n.nurse} will no longer be assigned to ${open.p.patient}, and nobody covers for them any more. The history keeps the record.`} confirmLabel="End assignment" onCancel={close} onConfirm={() => { end.mutate({ path: API.NURSE_ASSIGNMENTS.END(open.n.id) }); close(); }} />}
      {open?.kind === 'end-cover' && <Confirm title="End this cover?" body={`${open.n.nurse} no longer has ${open.p.patient} on ${shortDay(f.date)}, ${shiftName(f.shift).toLowerCase()} shift.`} confirmLabel="End cover" onCancel={close} onConfirm={() => { end.mutate({ path: API.NURSE_COVERS.END(open.n.coverId) }); close(); }} />}
    </>
  );
}

// The shifts of an assigned nurse. Someone who is not assigned is only covering today.
const shiftsWith = (a, nurseId) => a.nurses.filter(n => n.nurseProfileId === nurseId).map(n => (n.shift ? shiftName(n.shift) : 'Every shift')).join(', ') || 'Covering today';

export function NurseDashboard() {
  const { user } = useAuth(); const nav = useNavigate(); const [page, setPage] = useState(0);
  const { data, error, refetch } = useAdmissions({ nurseId: user.nurseProfileId, status: 'ADMITTED', page, size: 25 });
  return (
    <>
      <PageHead title="My assigned patients" sub={user.displayName} role="Nurse"><Link className="btn" to="/nursing/shifts">My shifts</Link></PageHead>
      <Card title="Patients" sub="Patients assigned to you, or that you cover today" pad={false}>
        {!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading patients…</div>) : data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Patient</th><th>Bed</th><th>Day</th><th>Shift</th><th>Reason</th><th>Attending physician</th></tr></thead><tbody>
          {data.items.map(a => <tr key={a.id} className="clk" onClick={() => nav(`/inpatients/${a.id}`)}><td className="nm"><Link to={`/inpatients/${a.id}`}>{a.patient.fullName}</Link><div className="sub sm">{a.patient.patientNo}</div></td><td>{bedLabel(a.location)}</td><td>{dayOfStay(a.admittedAt)}</td><td>{shiftsWith(a, user.nurseProfileId)}</td><td>{a.reason || '—'}</td><td>{a.attendingDoctor}</td></tr>)}
        </tbody></table></div><Pager data={data} onPage={setPage} /></> : <Empty icon="nurse" title="No patients assigned to you" body="Your supervisor assigns patients. Check back at the start of your shift." />}
      </Card>
    </>
  );
}

const MINE = 'My tasks'; const EVERY = 'All tasks';

export function NursingTasks() {
  const { user, can } = useAuth(); const [scope, setScope] = useState(user.nurseProfileId ? MINE : EVERY); const nurseProfileId = scope === MINE ? user.nurseProfileId : ''; const now = shiftNow();
  const tasks = useRecord(['nursing-tasks', nurseProfileId], withQuery(API.NURSING_TASKS.LIST, { nurseProfileId }));
  return <><PageHead title="Nursing tasks" sub={`${shiftHours(now.shift)} · ${longDate(now.date)}`}>
    {(user.nurseProfileId || can('NURSE_ASSIGNMENTS', 'WRITE')) && <Link className="btn" to="/nursing/tasks/print">Print shift list</Link>}
    {can('NURSING_TASKS', 'MANAGE') && <Link className="btn p" to={`/nursing/tasks/record${scope === EVERY ? '?all=true' : ''}`}>Record several</Link>}
  </PageHead><TaskTable query={tasks} tools={user.nurseProfileId && <Seg items={[MINE, EVERY]} value={scope} onChange={setScope} />} /></>;
}
