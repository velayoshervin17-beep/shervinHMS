import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { API, HOSPITAL_NAME } from '../constant';
import { SHIFT_HOURS, SHIFTS } from '../options';
import { age, bedLabel, clock, doneAt, longDate, nowInput, readable, shiftHours, shiftNow, todayInput } from '../format';
import { useChange, useNurses, useRecord, withQuery } from '../queries';
import { dueTime, fullDateTime } from '../time';
import WhoDidIt, { isMine, otherNurses, whoBody, whoDid } from '../components/WhoDidIt';
import { Empty, Field, Loaded, PageHead } from '../ui';

const keyOf = (t, due) => `${t.id}|${due}`;
const isFilled = e => Boolean(e && (e.done != null || e.notes?.trim()));

// What is missing in one row: { result, time, notes }.
function problems(e, due) {
  if (e.done == null) return { result: 'Choose Done or Not done' };
  if (!e.done) return e.notes?.trim() ? {} : { notes: 'Write why it was not done' };
  if (!e.time) return { time: 'Enter the time' };
  return doneAt(due, e.time) > nowInput() ? { time: 'Later than now' } : {};
}

// Everything a nurse wrote down on paper, entered at once. One row for each due time that is still open.
export function RecordTasks() {
  const { user } = useAuth(); const [sp] = useSearchParams(); const nurseProfileId = sp.get('all') ? '' : user.nurseProfileId; const now = shiftNow();
  const [entries, setEntries] = useState({}); const [nurses, setNurses] = useState({}); const [checked, setChecked] = useState(false); const [saved, setSaved] = useState(0); const [err, setErr] = useState('');
  const query = useRecord(['nursing-tasks', nurseProfileId ?? ''], withQuery(API.NURSING_TASKS.LIST, { nurseProfileId }));
  const rows = (query.data || []).flatMap(t => t.times.map(due => ({ t, due, key: keyOf(t, due) })));
  const filled = rows.filter(r => isFilled(entries[r.key])); const count = filled.length;
  const wrong = filled.filter(r => Object.keys(problems(entries[r.key], r.due)).length);
  // One answer for each patient. Someone who enters the work of two nurses for one patient saves twice.
  const did = t => whoDid(t, user, nurses[t.admissionId]);
  const unsigned = new Set(filled.filter(r => !did(r.t)).map(r => r.t.admissionId));
  const save = useChange({ onSuccess: () => { setSaved(count); setEntries({}); setNurses({}); setChecked(false); }, onError: e => setErr(e.message) });
  // Someone else can record a time while this page is open.
  const gone = query.data && !save.isPending ? Object.entries(entries).filter(([k, e]) => isFilled(e) && !rows.some(r => r.key === k)).length : 0;
  useEffect(() => { if (!count) return undefined; const warn = e => e.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [count]);

  const set = (key, change) => { setSaved(0); setErr(''); setEntries(all => ({ ...all, [key]: { ...all[key], ...change } })); };
  const submit = () => {
    setErr(''); setChecked(true); if (wrong.length || unsigned.size) return;
    save.mutate({ path: API.NURSING_TASKS.RECORD_SEVERAL, body: { entries: filled.map(({ t, due, key }) => { const e = entries[key]; return { taskId: t.id, dueAt: due, done: e.done, performedAt: e.done ? doneAt(due, e.time) : null, notes: e.notes, ...whoBody(did(t)) }; }) } });
  };
  const groups = Object.values(Object.groupBy(rows, r => r.t.admissionId)).map(g => g.sort((a, b) => a.due.localeCompare(b.due)));
  const toFix = [unsigned.size > 0 && `Choose who did the tasks for the ${unsigned.size === 1 ? 'patient' : `${unsigned.size} patients`} marked in red.`, wrong.length > 0 && `Fix ${wrong.length === 1 ? 'the row' : `the ${wrong.length} rows`} marked in red.`].filter(Boolean).join(' ');
  const whose = t => { const others = otherNurses(t, user).map(n => n.name).join(', '); return isMine(t, user) ? 'Your patient' : others ? `Assigned to ${others}` : 'No nurse assigned'; };
  return (
    <>
      <PageHead title="Record several tasks" sub={`${user.displayName} · ${shiftHours(now.shift)} · ${longDate(now.date)}`} />
      {saved > 0 && <div className="al ok" role="status">{saved} {saved === 1 ? 'entry' : 'entries'} saved.{query.data && !query.isFetching && rows.length > 0 && ` ${rows.length} still to record.`}</div>}
      {checked && toFix && <div className="al bad" role="alert">Nothing is saved yet. {toFix}</div>}
      {err && <div className="al bad" role="alert">{err}</div>}
      {gone > 0 && <div className="al warn" role="alert">{gone === 1 ? 'One time you filled in is' : `${gone} times you filled in are`} no longer open, because someone else recorded {gone === 1 ? 'it' : 'them'} or the task changed. {gone === 1 ? 'It' : 'They'} will not be saved.</div>}
      <div className="al info">Enter the time each task was done, not the time now. HMS saves both. Leave a row empty to record it later.</div>
      <Loaded query={query}>{() => (rows.length ? <>
        {groups.map(g => <section key={g[0].t.admissionId} className="card" style={{ overflow: 'hidden' }}>
          <div className="ch" style={{ borderBottom: 0 }}><div><h2 className="h2">{g[0].t.patientName}</h2><div className="sub sm">{bedLabel(g[0].t.location)} · {whose(g[0].t)}</div></div></div>
          <WhoDidIt several task={g[0].t} value={did(g[0].t)} onChange={who => { setSaved(0); setErr(''); setNurses(all => ({ ...all, [g[0].t.admissionId]: who })); }} error={checked && unsigned.has(g[0].t.admissionId) && 'Choose who did these tasks'} />
          <div className="rec hdr" aria-hidden="true"><span>Due</span><span>Task</span><span>Result</span><span>Time done</span><span>Notes</span></div>
          {g.map(r => <Row key={r.key} task={r.t} due={r.due} entry={entries[r.key] || {}} errors={checked && isFilled(entries[r.key]) ? problems(entries[r.key], r.due) : {}} onChange={change => set(r.key, change)} />)}
        </section>)}
        <div className="savebar"><span><b>{count} {count === 1 ? 'entry' : 'entries'} to save</b> <span className="sub">{rows.length - count} {rows.length - count === 1 ? 'row' : 'rows'} left empty</span></span><button className="btn p" disabled={!count || save.isPending} onClick={submit}>{save.isPending ? 'Saving…' : 'Save entries'}</button></div>
      </> : <Empty icon="check" title="Nothing left to record this shift" action={<Link className="btn" to="/nursing/tasks">Back to Nursing tasks</Link>} />)}</Loaded>
    </>
  );
}

function Row({ task, due, entry, errors, onChange }) {
  const what = `${task.task}, ${task.patientName}, due ${dueTime(due)}`; const at = entry.done && entry.time ? doneAt(due, entry.time) : null;
  const pick = done => onChange({ done: entry.done === done ? null : done }); const bad = Object.keys(errors).length > 0;
  return (
    <div className={`rec${bad ? ' bad' : ''}`}>
      <div className="due">{dueTime(due)}</div>
      <div className="what"><span className="nm">{task.task}</span>{task.notes && <div className="sub sm">{task.notes}</div>}</div>
      <div><div className="two" role="group" aria-label={`Result of ${what}`}><button type="button" className={entry.done === true ? 'y' : ''} aria-pressed={entry.done === true} onClick={() => pick(true)}>Done</button><button type="button" className={entry.done === false ? 'n' : ''} aria-pressed={entry.done === false} onClick={() => pick(false)}>Not done</button></div>{errors.result && <span className="em">{errors.result}</span>}</div>
      <div>{entry.done && <><span className="lab m-l" aria-hidden="true">Time done</span><input className={`in${errors.time ? ' x' : ''}`} type="time" aria-label={`Time done: ${what}`} aria-invalid={Boolean(errors.time)} value={entry.time || ''} onChange={e => onChange({ time: e.target.value })} />
        {errors.time ? <span className="em">{errors.time}</span> : at && (at.slice(0, 10) !== todayInput() || at.slice(0, 10) !== due.slice(0, 10)) && <span className="hint">{dueTime(at).replace(/,[^,]*$/, '')}{at.slice(0, 10) === todayInput() && 'today'}</span>}</>}</div>
      <div><span className="lab m-l" aria-hidden="true">Notes</span><input className={`in${errors.notes ? ' x' : ''}`} maxLength={4000} aria-label={`Notes: ${what}`} aria-invalid={Boolean(errors.notes)} placeholder={entry.done === false ? 'Why it was not done' : 'Readings or remarks'} value={entry.notes || ''} onChange={e => onChange({ notes: e.target.value })} />{errors.notes && <span className="em">{errors.notes}</span>}</div>
    </div>
  );
}

const DAYS_AHEAD = 7;
const lastDay = () => { const d = new Date(); d.setDate(d.getDate() + DAYS_AHEAD); return nowInput(d).slice(0, 10); };

// A paper list for the round: every due time in the shift, with space to write. The table heading holds the patient's name,
// so it is on every page that a long table runs over.
export function PrintShiftList() {
  const { user, can } = useAuth(); const start = shiftNow(); const anyNurse = can('NURSE_ASSIGNMENTS', 'WRITE'); const nurses = useNurses(anyNurse);
  const [nurse, setNurse] = useState(user.nurseProfileId || ''); const [date, setDate] = useState(start.date); const [shift, setShift] = useState(start.shift);
  const query = useRecord(['nursing-tasks', 'shift-list', nurse, date, shift], withQuery(API.NURSING_TASKS.SHIFT_LIST, { nurseProfileId: nurse, date, shift }), Boolean(nurse && date), { staleTime: 0 });
  return (
    <>
      <div className="noprint"><PageHead title="Print shift list" sub="Every due time in the shift, with space to write by hand."><button className="btn p" disabled={!query.data?.patients.length || query.isFetching} onClick={() => window.print()}>Print</button></PageHead></div>
      <section className="card cp noprint"><div className="fg">
        <Field label="Nurse">{anyNurse ? <select className="in" value={nurse} onChange={e => setNurse(e.target.value)}><option value="">Select…</option>{nurses.data?.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select> : <input className="in" value={user.displayName} disabled />}</Field>
        <Field label="Date" hint={shift === 'NT' ? 'The day the night shift starts' : undefined}><input className="in" type="date" max={lastDay()} value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Shift"><select className="in" value={shift} onChange={e => setShift(e.target.value)}>{SHIFTS.map(([v, l]) => <option key={v} value={v}>{l}, {SHIFT_HOURS[v]}</option>)}</select></Field>
      </div></section>
      {!nurse || !date ? <Empty icon="nurse" title={nurse ? 'Choose a date' : 'Choose a nurse'} /> : <Loaded query={query}>{list => (list.patients.length
        ? <div className="desk"><Sheet list={list} date={date} shift={shift} /></div>
        : <Empty icon="user" title="No patients assigned for this shift" body="A supervisor assigns patients under Nurse assignments." />)}</Loaded>}
    </>
  );
}

const EARLIER_SHOWN = 6;
function earlierText(rows) {
  const more = rows.length - EARLIER_SHOWN;
  return rows.slice(-EARLIER_SHOWN).map(r => `${r.task} (${dueTime(r.dueAt)})`).join(', ') + (more > 0 ? `, and ${more} older` : '');
}

function Sheet({ list, date, shift }) {
  return (
    <article className="a4">
      <header className="hd"><div><h2>Nursing task list</h2><div>{HOSPITAL_NAME}</div></div><div className="to"><b>{list.nurse}</b><br />{shiftHours(shift)}<br />{longDate(date)}</div></header>
      {list.patients.map(p => <section key={p.admissionId}>
        <h3>{p.patientName} · {bedLabel(p.location)}</h3>
        <div className="who">{age(p.dateOfBirth)} yrs, {readable(p.sex).toLowerCase()} · {p.patientNo}{p.allergies && <> · <b>{p.allergies.length ? `${p.allergies.length === 1 ? 'Allergy' : 'Allergies'}: ${p.allergies.join(', ')}` : 'No allergies recorded'}</b></>}</div>
        {p.earlier.length > 0 && <div className="who"><b>Not recorded yet from earlier:</b> {earlierText(p.earlier)}</div>}
        {p.tasks.length ? <table className="pl"><thead><tr><th scope="colgroup" colSpan={5} className="pt">{p.patientName} · {p.patientNo}</th></tr><tr><th scope="col" style={{ width: '12%' }}>Due</th><th scope="col" style={{ width: '32%' }}>Task</th><th scope="col" style={{ width: '8%' }}>Done</th><th scope="col" style={{ width: '15%' }}>Time done</th><th scope="col">Readings, or why not done</th></tr></thead><tbody>
          {p.tasks.map(t => <tr key={`${t.taskId}|${t.dueAt}`}><td>{clock(t.dueAt.slice(11))}</td><th scope="row">{t.task}{t.priority !== 'ROUTINE' && ` (${readable(t.priority).toLowerCase()})`}{t.notes && <div className="ins">{t.notes}</div>}</th><td><span className="box" /></td><td /><td /></tr>)}
        </tbody></table> : <div>No tasks due in this shift.</div>}
      </section>)}
      <section><b>Notes for the next shift</b><div className="space" /></section>
      <footer><span>Medicine doses are not on this list. See the medication chart.<br /><b>Has patient details. Shred after entering it in HMS.</b></span><span className="to">Printed {fullDateTime(nowInput())}</span></footer>
    </article>
  );
}
