import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Can, useAuth } from '../../auth';
import { API } from '../../constant';
import { PLAN_STATUS, TASK_FREQUENCY, TASK_PRIORITY } from '../../options';
import { bedLabel, fullDate, nowInput, readable, shiftName, todayInput } from '../../format';
import { useChange, useRecord, useStayRecord } from '../../queries';
import { useStore } from '../../store';
import { dueTime, fullDateTime } from '../../time';
import WithAdmission from '../../components/AdmissionPicker';
import FormModal from '../../components/FormModal';
import WhoDidIt, { whoBody, whoDid } from '../../components/WhoDidIt';
import { Badge, Card, Details, Empty, Field, Icon, Loaded, Modal, Seg, ActHead, RowMenu } from '../../ui';

// A held or closed task stays open while a time that passed is not recorded.
const isOpen = t => ['ACTIVE', 'ON_HOLD'].includes(t.status) || t.times.length > 0;
const isStopped = t => !['ACTIVE', 'ON_HOLD'].includes(t.status);
// The times a nurse can record now. An active task can also be recorded before its shift.
const recordable = t => (t.times.length ? t.times : t.status === 'ACTIVE' ? [t.dueAt] : []);
const SHOWN = 4;
const dueList = t => (t.times.length ? [...t.times.slice(0, SHOWN).map(x => dueTime(x)), ...(t.times.length > SHOWN ? [`and ${t.times.length - SHOWN} more`] : [])].join(', ') : isOpen(t) ? dueTime(t.dueAt) : '—');
const late = t => t.times.filter(x => new Date(x) <= new Date()).length;

export default function NursingCare(props) {
  const [view, setView] = useState('Tasks'); const tasks = useStayRecord(props.a.id, 'nursing-tasks', API.ADMISSIONS.NURSING_TASKS);
  return <>
    <div><Seg items={['Tasks', 'Care plan', 'Care activities']} value={view} onChange={setView} /></div>
    {view === 'Tasks' && <TaskTable query={tasks} admission={props.a} readOnly={!props.admitted} />}{view === 'Care plan' && <CarePlan {...props} />}{view === 'Care activities' && <Activities {...props} />}
  </>;
}

const NEED = [
  { k: 'careNeed', label: 'Nursing problem or care need', req: true, full: true, maxLength: 255 }, { k: 'goal', label: 'Goal', type: 'area' }, { k: 'intervention', label: 'Nursing intervention', type: 'area', req: true },
  { k: 'frequency', label: 'Frequency', maxLength: 100 }, { k: 'assignedTo', label: 'Assigned nurse or team', maxLength: 150 }, { k: 'startDate', label: 'Start date', type: 'date', req: true }, { k: 'reviewDate', label: 'Review date', type: 'date' },
  { k: 'status', label: 'Status', options: PLAN_STATUS },
];

function CarePlan({ a, admitted }) {
  const [edit, setEdit] = useState(null); const query = useStayRecord(a.id, 'nursing-care-plans', API.ADMISSIONS.NURSING_CARE_PLANS);
  return (
    <>
      <Card title="Nursing care plan" sub="Care needs are entered by staff. The system does not suggest them." pad={false} actions={admitted && <Can module="NURSING_TASKS" action="WRITE"><button className="btn p sm" onClick={() => setEdit({ startDate: todayInput(), status: 'ACTIVE' })}><Icon n="plus" s />Add care need</button></Can>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Care need</th><th>Goal</th><th>Intervention</th><th>Frequency</th><th>Assigned to</th><th>Start</th><th>Review</th><th>Status</th><ActHead /></tr></thead><tbody>
          {rows.map(x => <tr key={x.id}><td className="wrap-t"><b>{x.careNeed}</b></td><td className="wrap-t">{x.goal || '—'}</td><td className="wrap-t">{x.intervention}</td><td>{x.frequency || '—'}</td><td>{x.assignedTo || '—'}</td><td>{fullDate(x.startDate)}</td><td>{fullDate(x.reviewDate)}</td><td><Badge s={readable(x.status)} /></td><td className="act">{admitted && <Can module="NURSING_TASKS" action="WRITE"><RowMenu label={`Actions for ${x.careNeed}`} items={[['Edit', () => setEdit(x)]]} /></Can>}</td></tr>)}
        </tbody></table></div> : <Empty title="No care plan yet" />)}</Loaded>
      </Card>
      {edit && <FormModal title={edit.id ? 'Edit care need' : 'Add care need'} fields={NEED} initial={edit} done="Care plan saved" check={v => v.reviewDate && v.reviewDate < v.startDate && { reviewDate: 'Cannot be before the start date' }}
        toRequest={body => (edit.id ? { path: API.NURSING_CARE_PLANS.DETAIL(edit.id), method: 'PUT', body } : { path: API.ADMISSIONS.NURSING_CARE_PLANS(a.id), body })} onClose={() => setEdit(null)} />}
    </>
  );
}

const FILTERS = { Open: isOpen, Overdue: t => t.overdue, 'On hold': t => t.status === 'ON_HOLD', Closed: t => !isOpen(t), All: () => true };
const HOLD = { ON_HOLD: ['Put task on hold', 'Put on hold', 'Task put on hold'], DISCONTINUED: ['Discontinue task', 'Discontinue', 'Task discontinued'] };
// Who does it: the nurses assigned to the patient for the shift it falls in.
const who = t => (t.nurses.length ? t.nurses.join(', ') : 'No nurse assigned');

// Used on an admission, and on the Nursing tasks page for every admitted patient (without admission).
export function TaskTable({ query, admission, readOnly, tools }) {
  const { can } = useAuth(); const { toast } = useStore(); const [filter, setFilter] = useState('Open'); const [open, setOpen] = useState(null); const [ask, setAsk] = useState(null); const [add, setAdd] = useState(false);
  const resume = useChange({ onSuccess: t => toast('Task resumed', t.task), onError: e => toast('Not resumed', e.message, 'bad') });
  // A task from the treatment plan is held or discontinued by changing the order.
  const actions = t => { const act = !readOnly && can('NURSING_TASKS', 'MANAGE'); const own = act && !isStopped(t) && !t.treatmentPlanItemId; return [[act && recordable(t).length ? 'Record task' : 'View task', () => setOpen(t)],
    ...(own && t.status === 'ACTIVE' ? [['Put on hold', () => setAsk({ t, status: 'ON_HOLD' })]] : []), ...(own && t.status === 'ON_HOLD' ? [['Resume', () => resume.mutate({ path: API.NURSING_TASKS.STATUS(t.id), method: 'PATCH', body: { status: 'ACTIVE' } })]] : []),
    ...(own ? [['Discontinue', () => setAsk({ t, status: 'DISCONTINUED' }), true]] : [])]; };
  return (
    <>
      <Card pad={false} title="Tasks" actions={!readOnly && <Can module="NURSING_TASKS" action="WRITE"><button className="btn p sm" onClick={() => setAdd(true)}><Icon n="plus" s />Add task</button></Can>}>
        <div className="flt">{tools}<Seg items={Object.keys(FILTERS)} value={filter} onChange={setFilter} /></div>
        <Loaded query={query}>{all => { const rows = all.filter(FILTERS[filter]); return rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Task</th>{!admission && <th>Patient</th>}<th>Due</th><th>Frequency</th><th>Shift and nurse</th><th>Status</th><ActHead /></tr></thead><tbody>
          {rows.map(t => <tr key={t.id} className={t.overdue ? 'crit' : ''}><td className="wrap-t"><b>{t.task}</b>{t.priority !== 'ROUTINE' && <> <Badge s={readable(t.priority)} /></>}<div className="sub sm">{t.treatmentPlanItemId ? 'From treatment plan' : 'Added by nursing'}</div></td>{!admission && <td className="wrap-t"><Link to={`/inpatients/${t.admissionId}?tab=Nursing+care`}>{t.patientName}</Link><div className="sub sm">{bedLabel(t.location)}</div></td>}<td className="wrap-t">{dueList(t)}</td><td>{t.frequency}</td><td>{t.shift ? <>{shiftName(t.shift)}<div className="sub sm">{t.nurses.length ? who(t) : <span className="bd pending">No nurse assigned</span>}</div></> : t.lastRecord?.nurse || '—'}</td><td><div className="row">{t.overdue && <Badge s="Overdue">{late(t)} to record</Badge>}{(!t.overdue || t.status !== 'ACTIVE') && <Badge s={readable(t.status)} />}</div></td><td className="act"><RowMenu label={`Actions for ${t.task}`} items={actions(t)} /></td></tr>)}
        </tbody></table></div> : <Empty icon="check" title={filter === 'Overdue' ? 'Nothing overdue' : 'No tasks here'} />; }}</Loaded>
      </Card>
      {open && <Task task={open} readOnly={readOnly} onClose={() => setOpen(null)} />}
      {ask && <FormModal title={`${HOLD[ask.status][0]}?`} sub={`${ask.t.task} · ${ask.t.patientName}`} saveLabel={HOLD[ask.status][1]} done={HOLD[ask.status][2]} danger={ask.status === 'DISCONTINUED'} onClose={() => setAsk(null)}
        fields={[{ k: 'reason', label: 'Reason', type: 'area', req: true, full: true, maxLength: 500 }]} toRequest={body => ({ path: API.NURSING_TASKS.STATUS(ask.t.id), method: 'PATCH', body: { ...body, status: ask.status } })} />}
      {add && <AddTask admission={admission} onClose={() => setAdd(false)} />}
    </>
  );
}

// One task: record that it was done or why not, and see every time before.
function Task({ task: t, readOnly, onClose }) {
  const { can, user } = useAuth(); const { toast } = useStore(); const [choice, setChoice] = useState(null); const did = whoDid(t, user, choice); const times = recordable(t); const act = !readOnly && times.length > 0 && can('NURSING_TASKS', 'MANAGE');
  const [due, setDue] = useState(times[0]); const [day, setDay] = useState(times[0] && new Date(times[0]) < new Date() ? times[0].slice(0, 10) : todayInput()); const [time, setTime] = useState(''); const [notes, setNotes] = useState(''); const [err, setErr] = useState({});
  const records = useRecord(['nursing-tasks', String(t.id), 'records'], API.NURSING_TASKS.RECORDS(t.id));
  const save = useChange({ onSuccess: x => { toast(x.lastRecord.done ? 'Task done' : 'Recorded as not done', x.overdue ? `${late(x)} more to record` : x.status === 'ACTIVE' ? `Next due ${fullDateTime(x.dueAt)}` : x.task); onClose(); }, onError: e => setErr({ form: e.message }) });
  const pickDue = e => { setDue(e.target.value); setDay(e.target.value.slice(0, 10)); };
  const record = done => {
    const e = done ? (!time ? { time: 'Enter the time it was done' } : `${day}T${time}` > nowInput() ? { time: 'Later than now' } : {}) : notes.trim() ? {} : { notes: 'Write why it was not done' };
    if (!did) e.who = 'Choose who did this task';
    setErr(e); if (Object.keys(e).length) return;
    save.mutate({ path: API.NURSING_TASKS.RECORDS(t.id), body: { dueAt: due, done, performedAt: done ? `${day}T${time}` : null, notes, ...whoBody(did) } });
  };
  return (
    <Modal title={t.task} sub={`${t.patientName} · ${bedLabel(t.location)}`} size="lg" onClose={onClose} footer={act && <>
      <button className="btn" disabled={save.isPending} onClick={() => record(false)}>Not done</button><button className="btn p" disabled={save.isPending} onClick={() => record(true)}>Mark as done</button></>}>
      <Details of={[['Due', dueList(t)], ...(t.shift ? [['Shift', shiftName(t.shift)], ['Assigned for this shift', who(t)]] : []), ['Frequency', t.frequency], ['Last day', t.endsOn && fullDate(t.endsOn)], ['Priority', readable(t.priority)], ['Status', readable(t.status)], ['Source', t.treatmentPlanItemId ? 'Treatment plan' : 'Added by nursing'], ...(t.statusReason ? [['Reason', t.statusReason]] : []), ['Instructions', t.notes]]} />
      {!isStopped(t) && t.treatmentPlanItemId && <div className="al info">This comes from Orders & activities in the treatment plan. To hold, change or discontinue it, change the order there.</div>}
      {act && <WhoDidIt task={t} value={did} onChange={x => { setChoice(x); setErr(e => ({ ...e, who: undefined })); }} error={err.who} />}
      {act && <div className="fg">
        <Field label="Due time to record">{times.length > 1 ? <select className="in" value={due} onChange={pickDue}>{times.map(x => <option key={x} value={x}>{dueTime(x)}</option>)}</select> : <input className="in" value={dueTime(due)} disabled />}</Field>
        <Field label="Day done"><input className="in" type="date" max={todayInput()} value={day} onChange={e => setDay(e.target.value)} /></Field>
        <Field label="Time done" error={err.time} hint="When it was done, not the time now"><input className="in" type="time" value={time} onChange={e => setTime(e.target.value)} /></Field>
        <Field label="Notes" full error={err.notes} hint="Required when it was not done"><textarea className="in" maxLength={4000} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>}
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
      <div><div className="lab">History</div><div className="sub sm">Nurse is who did the task, or who was going to. Entered by is who typed it in.</div><Loaded query={records}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Due</th><th>Result</th><th>Time done</th><th>Nurse</th><th>Entered by</th><th>Notes</th></tr></thead><tbody>
        {rows.map(r => <tr key={r.id} className={r.nurse !== r.recordedBy ? 'hl2' : ''}><td>{fullDateTime(r.dueAt)}</td><td><Badge s={r.done ? 'Completed' : 'Not done'}>{r.done ? 'Done' : 'Not done'}</Badge></td><td>{fullDateTime(r.performedAt)}</td><td>{r.nurse || '—'}</td><td>{r.recordedBy || '—'}<div className="sub sm">{fullDateTime(r.recordedAt)}</div></td><td className="wrap-t">{r.notes || '—'}</td></tr>)}</tbody></table></div> : <div className="sub">Nothing recorded yet.</div>)}</Loaded></div>
    </Modal>
  );
}

function AddTask({ admission, onClose }) {
  const fields = [{ k: 'task', label: 'Task', req: true, full: true, maxLength: 500 }, { k: 'dueAt', label: 'First due', type: 'datetime-local', req: true }, { k: 'frequency', label: 'Frequency', req: true, options: TASK_FREQUENCY, hint: 'Every due time stays open until it is recorded' },
    { k: 'endsOn', label: 'Last day', type: 'date', hint: 'Leave empty to repeat until it is discontinued' }, { k: 'priority', label: 'Priority', options: TASK_PRIORITY }, { k: 'notes', label: 'Instructions', type: 'area', full: true }];
  return <WithAdmission admission={admission} title="Add nursing task" onClose={onClose}>{a => (
    <FormModal title="Add nursing task" sub={`${a.patient.fullName} · ${bedLabel(a.location)}`} note={() => <div className="al info">Orders from the doctor come from the treatment plan. The nurses assigned to this patient for the shift do the task.</div>} fields={fields} initial={{ frequency: 'Once', priority: 'ROUTINE' }} saveLabel="Add task" done="Task added"
      check={v => v.endsOn && v.dueAt && v.endsOn < v.dueAt.slice(0, 10) && { endsOn: 'Cannot be before the task is first due' }} toRequest={body => ({ path: API.ADMISSIONS.NURSING_TASKS(a.id), body })} onClose={onClose} />
  )}</WithAdmission>;
}

function Activities({ a, admitted }) {
  const [add, setAdd] = useState(false); const query = useStayRecord(a.id, 'care-activities', API.ADMISSIONS.CARE_ACTIVITIES);
  return (
    <>
      <Card title="Care activities" sub="Vital signs, doses and completed tasks are added here automatically" actions={admitted && <Can module="NURSING_TASKS" action="MANAGE"><button className="btn p sm" onClick={() => setAdd(true)}><Icon n="plus" s />Add activity</button></Can>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tlx">{rows.map(x => <div key={x.id} className="tli"><span className="t">{fullDateTime(x.performedAt)}</span><span className="d"><Icon n="check" s /></span><div><div className="row"><b>{x.activity}</b>{x.status !== 'COMPLETED' && <Badge s={readable(x.status)} />}</div><div className="sub sm">{x.performedBy}{x.notes && ` · ${x.notes}`}</div></div></div>)}</div> : <Empty title="No activities yet" />)}</Loaded>
      </Card>
      {add && <FormModal title="Add care activity" sub={a.patient.fullName} fields={[{ k: 'activity', label: 'Activity', req: true, full: true, maxLength: 400 }, { k: 'notes', label: 'Notes', type: 'area', full: true }]} done="Activity added" toRequest={body => ({ path: API.ADMISSIONS.CARE_ACTIVITIES(a.id), body })} onClose={() => setAdd(false)} />}
    </>
  );
}
