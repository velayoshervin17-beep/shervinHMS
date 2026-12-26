import { useState } from 'react';
import { useAuth } from '../auth';
import { API } from '../constant';
import { ABSENCE_TYPES, SHIFT_HOURS } from '../options';
import { bedLabel, dateRange, fullDate, shiftName, shiftNow, shortDay } from '../format';
import { useChange, useDoctors, useNurseCandidates, useNurses, useRecord } from '../queries';
import { useStore } from '../store';
import { Empty, Loaded, Modal } from '../ui';
import FormModal from './FormModal';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Asks for leave, reports an emergency absence, or changes one. Leave counts at once when this user may approve it.
// nurse: { nurseProfileId, name } to start with. today: an emergency absence that starts now.
export function LeaveForm({ leave, nurse, today, onClose, onSaved }) {
  const { can } = useAuth(); const { toast } = useStore(); const decides = can('STAFF_LEAVE', 'MANAGE'); const now = shiftNow();
  const nurses = useNurses(); const doctors = useDoctors(decides);
  const people = [...(nurses.data || []).map(n => [`nurseProfileId:${n.id}`, `${n.name} · Nurse`]), ...(decides ? doctors.data || [] : []).map(d => [`doctorProfileId:${d.id}`, `${d.name} · Doctor`])];
  const fixed = leave || nurse; const initial = leave ? { type: leave.type, firstDay: leave.firstDay, lastDay: leave.lastDay, note: leave.note } : today ? { type: 'EMERGENCY', firstDay: now.date, lastDay: now.date } : { type: 'LEAVE', firstDay: '', lastDay: '' };
  const types = leave && !decides ? ABSENCE_TYPES.filter(([k]) => k === leave.type) : ABSENCE_TYPES;
  const saved = x => { toast(x.status === 'REQUESTED' ? 'Leave request saved' : leave ? 'Leave saved' : x.type === 'EMERGENCY' ? 'Absence saved' : 'Leave saved', x.status === 'REQUESTED' ? 'It counts once it is approved.' : undefined); onSaved?.(x); };
  return <FormModal title={leave ? 'Edit leave' : today ? `${nurse.name} is absent today` : decides ? 'Add leave' : 'Ask for leave'} sub={leave ? leave.name : today ? 'Their patients need someone else for this shift.' : nurse ? nurse.name : undefined}
    initial={initial} saveLabel={today ? 'Save absence' : 'Save'} onClose={onClose} onSaved={saved}
    fields={[...(fixed ? [] : [{ k: 'person', label: 'Who is away', req: true, options: people }]), { k: 'type', label: 'Type', req: true, options: types },
      { k: 'firstDay', label: 'First day', type: 'date', req: true }, { k: 'lastDay', label: 'Last day', type: 'date', req: true, hint: 'A night shift counts for the day it starts.' },
      { k: 'note', label: 'Note', type: 'area', full: true, maxLength: 500, hint: 'Optional. Seen by the person and by people who handle leave.' }]}
    note={v => <div className="al info">{v.type === 'EMERGENCY' ? 'An emergency absence counts at once and starts today or tomorrow. Then choose who covers.' : decides ? 'Leave you add is approved at once. The supervisor then chooses who covers a nurse, and nobody can book a doctor on these days.' : 'The administrator approves it first. You choose who covers after that.'}</div>}
    check={v => (v.firstDay && v.lastDay && v.lastDay < v.firstDay ? { lastDay: 'Cannot be before the first day' } : {})}
    toRequest={({ person, ...body }) => {
      const [k, id] = person ? person.split(':') : ['nurseProfileId', leave ? null : nurse.nurseProfileId];
      return leave ? { path: API.STAFF_ABSENCES.DETAIL(leave.id), method: 'PUT', body } : { path: API.STAFF_ABSENCES.LIST, body: { ...body, [k]: Number(id) } };
    }} />;
}

const HELP = { WORKING: 'works this shift', NO_SCHEDULE: 'no weekly schedule', NOT_WORKING: 'extra shift' };
const keyOf = n => [n.admissionId, n.assignmentId, n.date, n.shift].join('|');

// One patient on one shift. adding: how many other rows of the same shift go to the chosen nurse too.
function CoverRow({ need, absentId, value, adding, onChange }) {
  const { data } = useNurseCandidates({ wardId: need.location.wardId, date: need.date, shift: need.shift });
  const nurses = (data?.nurses || []).filter(n => n.status !== 'AWAY' && n.nurseProfileId !== absentId);
  const order = ['WORKING', 'NO_SCHEDULE', 'NOT_WORKING']; nurses.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.patients.length - b.patients.length);
  const nurse = nurses.find(n => n.nurseProfileId === Number(value));
  return (
    <tr><td className="nm">{need.patient}<div className="sub sm">{bedLabel(need.location)}</div></td><td>{shortDay(need.date)}<div className="sub sm">{shiftName(need.shift)}, {SHIFT_HOURS[need.shift]}</div></td>
      <td><select className="in" aria-label={`Nurse covering ${need.patient}, ${shortDay(need.date)}, ${shiftName(need.shift)}`} value={value} onChange={e => onChange(e.target.value)}>{!need.nurse && <option value="">Nobody yet</option>}
        {need.nurse && !nurses.some(n => n.nurseProfileId === need.nurseProfileId) && <option value={need.nurseProfileId}>{need.nurse}</option>}{nurses.map(n => <option key={n.nurseProfileId} value={n.nurseProfileId}>{n.name} · {HELP[n.status]}</option>)}</select>
        {nurse && <div className="sub sm" style={{ marginTop: 4 }}>Has {plural(nurse.patients.length, 'patient')} and {plural(nurse.tasks.length, 'task')} in this shift{adding > 0 && `, and ${plural(adding, 'other patient')} from this list`}</div>}</td></tr>
  );
}

// Who takes the patients of a nurse on leave, shift by shift. The nurse gets them back afterwards.
export function ChooseCover({ leave, onClose }) {
  const query = useRecord(['staff-absences', leave.id, 'cover-needs'], API.STAFF_ABSENCES.COVER_NEEDS(leave.id), true, { staleTime: 0, refetchOnWindowFocus: false });
  return query.data ? <CoverForm leave={leave} needs={query.data} onClose={onClose} /> : <Modal title={`Choose cover for ${leave.name}`} onClose={onClose}><Loaded query={query}>{() => null}</Loaded></Modal>;
}

function CoverForm({ leave, needs, onClose }) {
  const { toast } = useStore(); const [chosen, setChosen] = useState({}); const [err, setErr] = useState(''); const valueOf = n => chosen[keyOf(n)] ?? String(n.nurseProfileId ?? '');
  const save = useChange({ onSuccess: () => { toast('Cover saved', 'The nurses are notified.'); onClose(); }, onError: e => setErr(e.message) });
  const changed = needs.filter(n => valueOf(n) && valueOf(n) !== String(n.nurseProfileId ?? '')); const open = needs.filter(n => !valueOf(n)).length;
  const sameShift = (a, b) => a.date === b.date && a.shift === b.shift && a.location.wardId === b.location.wardId;
  // The nurse chosen for one patient is offered for the rest of that shift too.
  const fill = () => { const next = { ...chosen }; needs.forEach(n => { if (next[keyOf(n)] || n.nurseProfileId) return; const model = needs.find(m => sameShift(m, n) && (next[keyOf(m)] || m.nurseProfileId)); if (model) next[keyOf(n)] = next[keyOf(model)] || String(model.nurseProfileId); }); setChosen(next); };
  const fillable = needs.some(n => !valueOf(n) && needs.some(m => sameShift(m, n) && valueOf(m)));
  const submit = () => save.mutate({ path: API.NURSE_COVERS.SAVE, body: { absenceId: leave.id, entries: changed.map(n => ({ admissionId: n.admissionId, assignmentId: n.assignmentId, nurseProfileId: Number(valueOf(n)), date: n.date, shift: n.shift })) } });
  return (
    <Modal title={`Choose cover for ${leave.name}`} sub={dateRange(leave.firstDay, leave.lastDay)} size="wide" onClose={onClose}
      footer={<><span className="sub sm">{open ? `${plural(open, 'shift')} still without a nurse` : needs.length ? 'Every shift is covered' : ''}</span><span className="sp" /><button className="btn" onClick={onClose}>{changed.length ? 'Cancel' : 'Close'}</button><button className="btn p" disabled={!changed.length || save.isPending} onClick={submit}>Save cover</button></>}>
      {needs.length ? <><div className="cv tw"><table className="tbl"><thead><tr><th>Patient</th><th>Shift</th><th>Covered by</th></tr></thead><tbody>
        {needs.map(n => <CoverRow key={keyOf(n)} need={n} absentId={leave.nurseProfileId} value={valueOf(n)} adding={changed.filter(m => m !== n && sameShift(m, n) && valueOf(m) === valueOf(n)).length} onChange={x => { setErr(''); setChosen({ ...chosen, [keyOf(n)]: x }); }} />)}
      </tbody></table></div>{fillable && <div><button className="btn sm" onClick={fill}>Use the same nurse for the rest of each shift</button></div>}
      <div className="al info">{leave.name} stays the assigned nurse and has these patients again after {fullDate(leave.lastDay)}. The list shows nurses of the same ward, for the next 14 days.</div></>
        : <Empty icon="check" title="No cover needed" body="This nurse has no patients on these days in the next 14 days." />}
      {err && <div className="al bad" role="alert">{err}</div>}
    </Modal>
  );
}
