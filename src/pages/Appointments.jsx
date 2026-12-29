import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { VISIT_TYPES } from '../options';
import { clock, fullDate, readable, todayInput } from '../format';
import { useBack } from '../pageHistory';
import { downloadCsv } from '../csv';
import { fetchAllAppointments, useAppointments, useChange, useDebounced, useDoctors, useRecord, withQuery } from '../queries';
import { useStore } from '../store';
import { AppointmentTable, who } from '../components/AppointmentActions';
import { DoctorAway, useDoctorLeave } from '../components/DoctorAway';
import PatientPicker from '../components/PatientPicker';
import SameDay from '../components/SameDay';
import { Card, Details, Empty, Field, Icon, Loaded, PageHead, Pager, Seg } from '../ui';

const STATUSES = { All: '', Pending: 'PENDING', Confirmed: 'CONFIRMED', 'Checked in': 'CHECKED_IN', Completed: 'COMPLETED', 'No show': 'NO_SHOW', Cancelled: 'CANCELLED' };
// Booked, but the doctor is on leave that day.
const TO_MOVE = 'To move';
const COLUMNS = [['Appointment', a => a.appointmentNo], ['Date', a => a.date], ['Time', a => clock(a.time)], ['Patient', who], ['Patient ID', a => a.patientNo || 'Guest'], ['Phone', a => a.patientPhone || a.guestPhone], ['Department', a => a.department], ['Doctor', a => a.doctor], ['Visit', a => readable(a.type)], ['Reason', a => a.reason], ['Booked through', a => readable(a.source)], ['Status', a => readable(a.status)]];
const period = ({ from, to }) => (from && from === to ? `on ${fullDate(from)}` : from && to ? `from ${fullDate(from)} to ${fullDate(to)}` : from ? `from ${fullDate(from)}` : to ? `until ${fullDate(to)}` : 'on all dates');

// The filters are kept in the address, so Back returns to the same list. Without any, it shows today, and a doctor sees their own visits.
export function Appointments() {
  const { user } = useAuth(); const { toast } = useStore(); const doctors = useDoctors(); const [sp, setSp] = useSearchParams(); const get = (k, otherwise = '') => sp.get(k) ?? otherwise;
  const f = { from: get('from', todayInput()), to: get('to', todayInput()), q: get('q'), department: get('department'), doctorId: get('doctor', String(user.doctorProfileId || '')), source: get('source'), status: get('status'), unlinked: get('unlinked'), toMove: get('toMove') };
  const [text, setText] = useState(f.q); const q = useDebounced(text.trim()); const page = Number(get('page', '0')) || 0; const [exporting, setExporting] = useState(false);
  const show = (change, at = 0) => { const { doctorId: doctor, ...rest } = { ...f, q: text.trim(), ...change }; setSp({ ...rest, doctor, page: String(at) }, { replace: true }); };
  const set = k => e => show({ [k]: e.target.value });
  // A search that is still being typed is not in the address yet. With a first day the list goes forward from it, otherwise the latest comes first.
  const filter = { ...f, q, ascending: Boolean(f.from) }; const query = useAppointments({ ...filter, page: q === f.q ? page : 0, size: 25 });
  const clear = () => { setText(''); setSp({ from: '', to: '', doctor: '' }, { replace: true }); };
  const filtered = Boolean(f.from || f.to || q || f.department || f.doctorId || f.source || f.status || f.unlinked || f.toMove);
  const departments = [...new Set((doctors.data || []).map(d => d.department).filter(Boolean))].sort(); const listed = (doctors.data || []).filter(d => !f.department || d.department === f.department);
  const exportList = async () => { setExporting(true); try { downloadCsv(`appointments-${todayInput()}.csv`, COLUMNS, await fetchAllAppointments(filter)); } catch (e) { toast('The list was not exported', e.message); } finally { setExporting(false); } };
  return (
    <>
      <PageHead title="Appointments" sub={`Outpatient visits ${period(f)}`}>
        <button className="btn" disabled={exporting || !query.data?.totalItems} onClick={exportList}>{exporting ? 'Exporting…' : 'Export'}</button><Link className="btn" to="/appointments/calendar">Calendar</Link><Can module="APPOINTMENTS" action="WRITE"><Link className="btn p" to="/appointments/book"><Icon n="plus" s />Book appointment</Link></Can></PageHead>
      <Card pad={false}>
        <div className="flt lab-f">
          <Field label="Search"><input className="in wide" type="search" placeholder="Name, patient ID, phone or number" value={text} onChange={e => setText(e.target.value)} onBlur={() => q !== f.q && show({})} /></Field>
          <Field label="From"><input type="date" className="in" value={f.from} max={f.to || undefined} onChange={set('from')} /></Field><Field label="To"><input type="date" className="in" value={f.to} min={f.from || undefined} onChange={set('to')} /></Field>
          <Field label="Department"><select className="in" value={f.department} onChange={e => show({ department: e.target.value, doctorId: '' })}><option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Doctor"><select className="in" value={f.doctorId} onChange={set('doctorId')}><option value="">All doctors</option>{listed.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Booked through"><select className="in" value={f.source} onChange={set('source')}><option value="">Any</option><option value="ONLINE">Online</option><option value="FRONT_DESK">Front desk</option></select></Field>
          <Field label="Patients"><select className="in" value={f.unlinked} onChange={set('unlinked')}><option value="">All</option><option value="true">Guests without a record</option></select></Field>
          <Seg items={[...Object.keys(STATUSES), TO_MOVE]} value={f.toMove ? TO_MOVE : Object.keys(STATUSES).find(k => STATUSES[k] === f.status)} onChange={k => show(k === TO_MOVE ? { status: '', toMove: 'true', to: '' } : { status: STATUSES[k], toMove: '' })} />
          {filtered && <button className="btn g sm" onClick={clear}>Clear filters</button>}</div>
        <Loaded query={query}>{data => (data.items.length ? <><AppointmentTable items={data.items} /><Pager data={data} onPage={n => show({}, n)} /></>
          : f.toMove ? <Empty icon="check" title="Nothing to move" body="No booked appointment falls on a day its doctor is on leave." />
          : filtered ? <Empty icon="search" title="No appointments match" body="Change the filters, or clear them to see every appointment." action={<button className="btn" onClick={clear}>Clear filters</button>} />
            : <Empty icon="cal" title="No appointments yet" body="Appointments appear here once a guest or staff member books one." />)}</Loaded>
      </Card>
    </>
  );
}

const STEPS = ['Doctor', 'Date & time', 'Patient', 'Review'];

const DAY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DAY_NAME = { SUN: 'Sun', MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat' };
const DAY_ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const fmtDays = days => DAY_ORDER.filter(d => (days || []).includes(d)).map(d => DAY_NAME[d]).join(' • ');
const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayKey = iso => DAY[new Date(`${iso}T00:00`).getDay()];
const dayLabel = iso => { const d = new Date(`${iso}T00:00`); return { wk: DAY_NAME[dayKey(iso)], day: d.getDate(), mon: d.toLocaleString('en-PH', { month: 'short' }) }; };
const next7 = from => Array.from({ length: 7 }, (_, i) => addDays(from, i));

export function BookAppointment() {
  const { toast } = useStore(); const nav = useNavigate(); const { back } = useBack(); const doctors = useDoctors(); const leaveOf = useDoctorLeave(); const today = todayInput();
  const [step, setStep] = useState(1); const [err, setErr] = useState({}); const [docQ, setDocQ] = useState(''); const [docDept, setDocDept] = useState('');
  const [v, setV] = useState({ doctor: null, date: today, time: '', type: 'CONSULTATION', reason: '', patient: null });
  const slots = useRecord(['slots', v.doctor?.id, v.date], withQuery(API.DOCTORS.SLOTS(v.doctor?.id), { date: v.date }), Boolean(v.doctor && v.date), { staleTime: 0 });
  const schedules = useRecord(['doctor-schedules', v.doctor?.id], API.DOCTORS.SCHEDULES(v.doctor?.id), Boolean(v.doctor?.id));
  const set = k => e => setV({ ...v, [k]: e.target.value });
  const save = useChange({
    onSuccess: a => { toast('Appointment booked', `${a.appointmentNo} · ${fullDate(a.date)}, ${clock(a.time)}`); nav(`/appointments/${a.id}`, { replace: true }); },
    // Someone else took the time: choose another one.
    onError: e => { if (e.status === 409) { setV(x => ({ ...x, time: '' })); setStep(2); } setErr({ form: e.message }); },
  });
  const check = () => {
    if (step === 1) return v.doctor ? {} : { form: 'Choose a doctor' };
    if (step === 2) return v.time ? {} : { form: 'Choose a free time' };
    if (step > 3) return {};
    return { ...(v.patient ? {} : { patient: 'Choose a patient' }), ...(v.reason.trim() ? {} : { reason: 'Enter the reason for the visit' }) };
  };
  const next = () => {
    const e = check(); setErr(e); if (Object.keys(e).length) return;
    if (step < 4) { setStep(step + 1); return; }
    save.mutate({ path: API.APPOINTMENTS.LIST, body: { patientId: v.patient.id, doctorProfileId: v.doctor.id, date: v.date, time: v.time, type: v.type, reason: v.reason, source: 'FRONT_DESK' } });
  };
  const workDays = new Set((schedules.data || []).filter(s => s.active).flatMap(s => s.days));
  const hasSchedule = (schedules.data || []).some(s => s.active);
  const days = next7(today);

  return (
    <>
      <PageHead title="Book appointment" sub="Front desk booking" />
      <div className="steps">{STEPS.map((l, i) => <span key={l} className="row" style={{ gap: 8 }} aria-current={i + 1 === step ? 'step' : undefined}>{i > 0 && <span className="st-bar" />}<span className={`st ${i + 1 < step ? 'done' : i + 1 === step ? 'cur' : ''}`}><span className="n">{i + 1 < step ? '✓' : i + 1}</span>{l}</span></span>)}</div>
      <Card>
        {step === 1 && <Loaded query={doctors}>{list => {
          const departments = [...new Set(list.map(d => d.department).filter(Boolean))].sort();
          const pickedDept = docDept || v.doctor?.department || '';
          const q = docQ.trim().toLowerCase();
          const shown = list.filter(d => (!pickedDept || d.department === pickedDept) && (!q || [d.name, d.department, d.detail].some(x => (x || '').toLowerCase().includes(q))));
          return list.length ? <div className="col" style={{ gap: 12 }}>
            <div className="bk4-doc-toolbar staff-doc-toolbar">
              <Field label="Search doctor"><input className="in" type="search" placeholder="Name or specialty" value={docQ} onChange={e => setDocQ(e.target.value)} /></Field>
              <Field label="Filter by department"><select className="in" value={pickedDept} onChange={e => setDocDept(e.target.value)}><option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select></Field>
              <div className="bk4-doc-count" aria-live="polite"><b>{shown.length}</b> {shown.length === 1 ? 'doctor' : 'doctors'} found</div>
            </div>
            {shown.length ? <div className="bk4-docs staff-docs">
              {shown.map(d => {
                const on = v.doctor?.id === d.id;
                const days = Array.isArray(d.days) ? DAY_ORDER.filter(day => d.days.includes(day)) : null;
                const hasDays = !!(days && days.length);
                return <button type="button" key={d.id} aria-pressed={on} className={`bk4-doc staff-doc${on ? ' on' : ''}`} onClick={() => { if (!on) setV({ ...v, doctor: d, date: today, time: '' }); }} onDoubleClick={() => { if (on) setV({ ...v, doctor: null, time: '' }); }}>
                  <div className="bk4-doc-top">
                    <span className="bk4-avatar">{initials(d.name)}</span>
                    <div className="bk4-doc-id">
                      <b className="bk4-doc-name">{d.name}</b>
                      <span className="sub sm">{d.detail || 'General practice'}</span>
                    </div>
                    <span className={`bk4-sel ${on ? 'on' : ''}`}>{on ? <><Icon n="check" s /> Selected</> : 'Select'}</span>
                  </div>
                  <div className="bk4-doc-meta">
                    {d.department && <span className="bk4-dept-pill">{d.department}</span>}
                    <span className={`bk4-days${hasDays ? ' ok' : ''}`}><Icon n="cal" s /> {days ? (hasDays ? <><span className="bk4-days-dot" aria-hidden="true" />{fmtDays(days)}</> : 'No clinic schedule set') : 'Schedule not shown'}</span>
                  </div>
                </button>;
              })}
            </div>
              : <Empty icon="search" title="No doctors match" body="Try another name or department." action={<button type="button" className="btn" onClick={() => { setDocQ(''); setDocDept(''); }}>Clear filters</button>} />}
          </div> : <Empty icon="steth" title="No doctors yet" body="An administrator adds doctors." />;
        }}</Loaded>}
        {step === 2 && <div className="col">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div><div className="lab">Date and time for {v.doctor.name}</div>{hasSchedule && <div className="sub sm">Schedule: {['MON','TUE','WED','THU','FRI','SAT','SUN'].filter(d => workDays.has(d)).map(d => DAY_NAME[d]).join(', ')}</div>}</div>
            <Field label="Pick a date"><input type="date" className="in" style={{ maxWidth: 180 }} min={today} value={v.date} onChange={e => setV({ ...v, date: e.target.value, time: '' })} /></Field>
          </div>
          <div className="daypick" role="radiogroup" aria-label="Next 7 days">{days.map(day => {
            const on = day === v.date; const works = !hasSchedule || workDays.has(dayKey(day)); const away = leaveOf(v.doctor.id, day); const label = dayLabel(day);
            return <button type="button" key={day} role="radio" aria-checked={on} className={`daybtn${on ? ' on' : ''}${!works ? ' off' : ''}`} onClick={() => setV({ ...v, date: day, time: '' })}>
              <span className="wk">{label.wk}</span><b>{label.day}</b><span className="sub sm">{label.mon}</span>
              <span className={`daynote ${away ? 'away' : works ? 'work' : ''}`}>{away ? 'On leave' : works ? 'Scheduled' : 'No schedule'}</span>
            </button>;
          })}</div>
          <div className="lab">Free times on {fullDate(v.date)}</div>
          {v.date && <Loaded query={slots}>{list => (list.length ? <div className="slots">{list.map(({ time }) => <button type="button" key={time} aria-pressed={v.time === time} className={`slot${v.time === time ? ' on' : ''}`} onClick={() => setV({ ...v, time })}>{clock(time)}</button>)}</div>
            : leaveOf(v.doctor.id, v.date) ? <DoctorAway name={v.doctor.name} leave={leaveOf(v.doctor.id, v.date)} onPick={date => setV({ ...v, date, time: '' })} />
            : <Empty icon="cal" title="No free times on this date" body={hasSchedule && !workDays.has(dayKey(v.date)) ? `${v.doctor.name} has no clinic schedule on ${DAY_NAME[dayKey(v.date)]}. Pick a scheduled day, or choose another date.` : 'The doctor has no schedule that day, or every time is taken. Pick another date.'} action={<Link className="btn" to="/appointments/schedules">See doctor schedules</Link>} />)}</Loaded>}
        </div>}
        {step === 3 && <div className="fg c2">
            <Field label="Patient" req error={err.patient} full><PatientPicker value={v.patient} onChange={patient => setV({ ...v, patient })} /></Field>
            <Field label="Visit type"><select className="in" value={v.type} onChange={set('type')}>{VISIT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Reason for visit" req error={err.reason} full><textarea className="in" maxLength={1000} value={v.reason} onChange={set('reason')} /></Field>
            {v.patient && <div className="full"><SameDay date={v.date} patientId={v.patient.id} /></div>}</div>}
        {step === 4 && <div className="col"><Details of={[['Doctor', v.doctor.name], ['Date and time', `${fullDate(v.date)}, ${clock(v.time)}`], ['Patient', `${v.patient.fullName} · ${v.patient.patientNo}`], ['Type', readable(v.type)], ['Reason', v.reason]]} /><SameDay date={v.date} patientId={v.patient.id} /></div>}
        {err.form && <div className="al bad" role="alert" style={{ marginTop: 14 }}>{err.form}</div>}
      </Card>
      <div className="navb"><button className="btn" onClick={() => { setErr({}); if (step > 1) setStep(step - 1); else back(); }}>Back</button><button className="btn o" disabled={save.isPending} onClick={next}>{step === 4 ? 'Confirm booking' : 'Continue'}</button></div>
    </>
  );
}
