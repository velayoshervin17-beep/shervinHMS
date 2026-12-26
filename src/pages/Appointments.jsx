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

export function BookAppointment() {
  const { toast } = useStore(); const nav = useNavigate(); const { back } = useBack(); const doctors = useDoctors(); const leaveOf = useDoctorLeave(); const today = todayInput();
  const [step, setStep] = useState(1); const [err, setErr] = useState({});
  const [v, setV] = useState({ doctor: null, date: today, time: '', type: 'CONSULTATION', reason: '', patient: null });
  const slots = useRecord(['slots', v.doctor?.id, v.date], withQuery(API.DOCTORS.SLOTS(v.doctor?.id), { date: v.date }), Boolean(v.doctor && v.date), { staleTime: 0 });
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
  return (
    <>
      <PageHead title="Book appointment" sub="Front desk booking" />
      <div className="steps">{STEPS.map((l, i) => <span key={l} className="row" style={{ gap: 8 }} aria-current={i + 1 === step ? 'step' : undefined}>{i > 0 && <span className="st-bar" />}<span className={`st ${i + 1 < step ? 'done' : i + 1 === step ? 'cur' : ''}`}><span className="n">{i + 1 < step ? '✓' : i + 1}</span>{l}</span></span>)}</div>
      <Card>
        {step === 1 && <Loaded query={doctors}>{list => (list.length ? <div className="pick c3">{list.map(d => <button type="button" key={d.id} aria-pressed={v.doctor?.id === d.id} className={`oc${v.doctor?.id === d.id ? ' on' : ''}`} onClick={() => setV({ ...v, doctor: d, time: '' })}><b>{d.name}</b><span className="sub sm">{[d.detail, d.department].filter(Boolean).join(' · ')}</span></button>)}</div> : <Empty icon="steth" title="No doctors yet" body="An administrator adds doctors." />)}</Loaded>}
        {step === 2 && <div className="col"><Field label="Date"><input type="date" className="in" style={{ maxWidth: 220 }} min={today} value={v.date} onChange={e => setV({ ...v, date: e.target.value, time: '' })} /></Field>
          <div className="lab">Free times for {v.doctor.name}</div>
          {v.date && <Loaded query={slots}>{list => (list.length ? <div className="slots">{list.map(({ time }) => <button type="button" key={time} aria-pressed={v.time === time} className={`slot${v.time === time ? ' on' : ''}`} onClick={() => setV({ ...v, time })}>{clock(time)}</button>)}</div>
            : leaveOf(v.doctor.id, v.date) ? <DoctorAway name={v.doctor.name} leave={leaveOf(v.doctor.id, v.date)} onPick={date => setV({ ...v, date, time: '' })} />
            : <Empty icon="cal" title="No free times on this date" body="The doctor has no schedule that day, or every time is taken. Pick another date." action={<Link className="btn" to="/appointments/schedules">See doctor schedules</Link>} />)}</Loaded>}</div>}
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
