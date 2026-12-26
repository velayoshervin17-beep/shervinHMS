import { useState } from 'react';
import { API } from '../constant';
import { SHIFT_HOURS, SHIFTS } from '../options';
import { bedLabel, clock, dateRange, shiftName, shiftNow, shortDay, todayInput, weekdays } from '../format';
import { useChange, useNurseCandidates } from '../queries';
import { useStore } from '../store';
import { Empty, Field, Loaded, Modal } from '../ui';

const EVERY = 'EVERY';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Can this nurse take the shift on that day? group is where they are listed.
const GROUPS = [['Works this shift', n => n.status === 'WORKING'], ['No weekly schedule or ward yet', n => n.status === 'NO_SCHEDULE'], ['Not on this shift that day', n => n.status === 'NOT_WORKING'], ['Away', n => n.status === 'AWAY']];

function note(n) {
  if (n.status === 'AWAY') return 'On leave';
  if (n.status === 'NOT_WORKING') return n.worksShift ? `${shiftName(n.worksShift)} that day` : 'Day off';
  return n.away.length ? `Leave ${dateRange(n.away[0].firstDay, n.away[0].lastDay)}` : '';
}

function NurseChoice({ n, on, onPick }) {
  const overdue = n.tasks.filter(t => t.overdue).length;
  return (
    <label className={`cho nw${on ? ' on' : ''}${n.status === 'AWAY' ? ' off' : ''}`}><input type="radio" name="nurse" checked={on} disabled={n.status === 'AWAY'} onChange={onPick} />
      <span><b>{n.name}</b><span className="sub sm">{[n.ward, n.days && weekdays(n.days)].filter(Boolean).join(' · ')}</span></span>
      <span className="num">{n.patients.length}</span><span className="num">{n.tasks.length}{overdue > 0 && <small>{overdue} overdue</small>}</span><span>{note(n) && <span className={`bd ${n.status === 'WORKING' ? 'pending' : 'cancelled'}`}>{note(n)}</span>}</span></label>
  );
}

// What the nurse would have to do in the shift, with this patient's tasks marked.
function Workload({ nurse, date, shift, own }) {
  const has = nurse.patients.some(p => p.admissionId === own.admissionId);
  const tasks = [...nurse.tasks, ...(has ? [] : own.tasks.map(t => ({ ...t, added: true })))].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return (
    <div className="col" style={{ gap: 10 }}><div><h3 className="h3">{nurse.name} with this patient</h3><div className="sub sm">{plural(nurse.patients.length + (has ? 0 : 1), 'patient')} · {plural(tasks.length, 'task')} due · {shortDay(date)}, {SHIFT_HOURS[shift]}</div></div>
      {tasks.length ? <div className="tks">{tasks.map((t, i) => <div key={i} className={`tk${t.added ? ' new' : ''}`}><b>{clock(t.dueAt.slice(11))}</b><span>{t.task}<span className="sub sm">{t.patient}{t.overdue && ' · Overdue'}</span></span>{t.added && <span className="tag">New</span>}</div>)}</div> : <div className="sub">No tasks due in this shift.</div>}</div>
  );
}

// Only nurses of the patient's ward are listed.
// Assigns a nurse until someone ends it. A nurse who never works the shift, or who stands in for the assigned one, takes only that day.
// patient: { admissionId, patient, location }. standInFor: the assignment { id, nurseProfileId, nurse } that needs cover on that date.
export default function AssignNurse({ patient, date, shift, standInFor, onClose }) {
  const { toast } = useStore(); const now = shiftNow(); const today = todayInput(); const [err, setErr] = useState('');
  const [v, setV] = useState({ date: standInFor ? date : !date || date < today ? today : date, shift: shift || now.shift, nurse: null });
  const at = v.shift === EVERY ? now.shift : v.shift; const query = useNurseCandidates({ admissionId: patient.admissionId, date: v.date, shift: at });
  const nurse = query.data?.nurses.find(n => n.nurseProfileId === v.nurse); const oneDay = Boolean(standInFor) || (v.shift !== EVERY && nurse?.status === 'NOT_WORKING' && !nurse.days?.length);
  const save = useChange({ onSuccess: () => { toast(oneDay ? 'Cover saved' : 'Nurse assigned', `${nurse.name} · ${patient.patient}`); onClose(); }, onError: e => setErr(e.message) });
  const submit = () => {
    if (!nurse) { setErr('Choose a nurse'); return; }
    setErr('');
    save.mutate(oneDay ? { path: API.NURSE_COVERS.SAVE, body: { entries: [{ admissionId: patient.admissionId, assignmentId: standInFor?.id ?? null, nurseProfileId: nurse.nurseProfileId, date: v.date, shift: v.shift }] } }
      : { path: API.ADMISSIONS.NURSES(patient.admissionId), body: { nurseProfileId: nurse.nurseProfileId, shift: v.shift === EVERY ? null : v.shift, startsOn: v.date > today ? v.date : null } });
  };
  const missing = nurse?.days && v.shift !== EVERY && !oneDay && ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].filter(d => !nurse.days.includes(d));
  return (
    <Modal title={standInFor ? `Choose cover for ${standInFor.nurse}` : 'Assign nurse'} size="wide" sub={`${patient.patient} · ${bedLabel(patient.location)}${standInFor ? ` · ${shortDay(v.date)}, ${shiftName(v.shift).toLowerCase()} shift` : ''}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn p" disabled={save.isPending} onClick={submit}>{oneDay ? 'Save cover' : 'Assign nurse'}</button></>}>
      {!standInFor && <div className="fg c2">
        <Field label="Shift"><select className="in" value={v.shift} onChange={e => setV({ ...v, shift: e.target.value })}>{SHIFTS.map(([k, l]) => <option key={k} value={k}>{l}, {SHIFT_HOURS[k]}</option>)}<option value={EVERY}>Every shift they work</option></select></Field>
        <Field label="Starts" hint={oneDay ? 'For this day only.' : 'Continues until you end it.'}><input type="date" className="in" min={today} value={v.date} onChange={e => e.target.value && setV({ ...v, date: e.target.value })} /></Field></div>}
      <Loaded query={query}>{({ nurses, patientTasks }) => { const list = nurses.filter(n => n.nurseProfileId !== standInFor?.nurseProfileId); const own = { admissionId: patient.admissionId, tasks: patientTasks };
        if (!list.length) return <Empty icon="nurse" title={`No nurse belongs to ${patient.location.ward}`} body="Set the ward of a nurse in Nurse schedules, or lend one for a day with Change one day." />;
        return <div className="asg"><div className="col" style={{ gap: 8 }}><div className="nw hdn" aria-hidden="true"><span /><span>Nurse</span><span>Patients</span><span>Tasks due</span><span /></div>
          {GROUPS.map(([label, belongs]) => { const some = list.filter(belongs); return some.length > 0 && <div key={label} className="col" style={{ gap: 8 }}><div className="lab">{label}</div>{some.map(n => <NurseChoice key={n.nurseProfileId} n={n} on={n.nurseProfileId === v.nurse} onPick={() => { setErr(''); setV({ ...v, nurse: n.nurseProfileId }); }} />)}</div>; })}</div>
          {nurse ? <Workload nurse={nurse} date={v.date} shift={at} own={own} /> : <div className="sub">Choose a nurse to see what they already have in this shift.</div>}</div>; }}</Loaded>
      {nurse && (oneDay ? <div className="al info">{nurse.name} takes this patient on {shortDay(v.date)} only{standInFor ? `. ${standInFor.nurse} stays the assigned nurse` : ', because they do not work this shift in their weekly schedule'}.</div>
        : missing?.length > 0 && <div className="al info">{nurse.name} does not work this shift on {weekdays(missing)}. The patient still needs another nurse on those days.</div>)}
      {err && <div className="al bad" role="alert">{err}</div>}
    </Modal>
  );
}
