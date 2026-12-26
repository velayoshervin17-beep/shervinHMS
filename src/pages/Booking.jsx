import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { API, HOSPITAL_NAME } from '../constant';
import { age, clock, fullDate, readable, todayInput } from '../format';
import { nameErrors } from '../names';
import { BLOOD_TYPES, SEX, VISITED_BEFORE } from '../options';
import { newClient, useChange, useRecord, withQuery } from '../queries';
import { Badge, Card, Details, Empty, Field, Icon, Loaded, useForm } from '../ui';

// Booking for guests, without signing in. It makes an appointment that the front desk confirms, never a patient record.
const STEPS = ['Department', 'Physician', 'Date & time', 'Your details', 'Review', 'Confirmed'];
const NO_DETAILS = { firstName: '', middleName: '', lastName: '', dateOfBirth: '', sex: '', phone: '', email: '', address: '', bloodType: '', reason: '', additionalNotes: '', visitedBefore: '', patientIdProvided: '', agree: false };
const LONG_DATE = new Intl.DateTimeFormat('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const asDate = day => new Date(`${day}T00:00`);
const longDate = day => LONG_DATE.format(asDate(day));
const nextMonth = (month, by) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export default function Booking() {
  const [client] = useState(newClient);
  return <QueryClientProvider client={client}><BookingSteps /></QueryClientProvider>;
}

function BookingSteps() {
  const [sp, setSp] = useSearchParams(); const heading = useRef(null);
  const [department, setDepartment] = useState(null); const [doctor, setDoctor] = useState(null); // doctor: { id: '' } means any
  const [date, setDate] = useState(''); const [slot, setSlot] = useState(null); const [done, setDone] = useState(null); const [taken, setTaken] = useState('');
  const form = useForm(NO_DETAILS); const { v, setErr } = form; const [checked, setChecked] = useState(false);

  // The step is in the address, so the browser's Back button goes one step back. It cannot skip ahead.
  const ready = !department ? 1 : !doctor ? 2 : !slot ? 3 : !checked ? 4 : 5;
  const step = done ? 6 : Math.min(Math.max(Number(sp.get('step')) || 1, 1), ready);
  const go = (n, options) => setSp(n === 1 ? {} : { step: n }, options);
  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [step]);

  const save = useChange({
    onSuccess: x => { setDone(x); go(6, { replace: true }); },
    onError: e => {
      if (e.status === 409) { setSlot(null); setTaken(`${clock(slot.time)} on ${fullDate(date)} was just taken. Your details are kept. Choose another time.`); go(3); }
      if (e.status === 400 && e.errors?.length) { setErr(Object.fromEntries(e.errors.map(x => [x.field, 'Check this answer']))); setChecked(false); go(4); }
    },
  });
  const book = () => save.mutate({
    path: API.BOOKING.APPOINTMENTS,
    body: { ...Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'agree').map(([k, x]) => [k, x.trim() || null])), doctorProfileId: slot.doctorProfileId, date, time: slot.time, patientIdProvided: (v.visitedBefore === 'YES' && v.patientIdProvided.trim()) || null },
  });

  const summary = <Summary {...{ department, doctor, date, slot }} />;
  const title = (text, sub) => <div className="col" style={{ gap: 4 }}><h1 className="h1" ref={heading} tabIndex={-1}>{text}</h1>{sub && <p className="sub">{sub}</p>}</div>;
  const nav = (label, can, next) => <div className="navb">{step === 1 ? <Link className="btn" to="/">Back</Link> : <button className="btn" onClick={() => go(step - 1)}>Back</button>}<button className="btn a" disabled={!can} onClick={next || (() => go(step + 1))}>{label}</button></div>;
  return (
    <div className="wrap book">
      <ol className="steps" aria-label="Booking progress">{STEPS.map((label, i) => <li key={label} className={`st ${i + 1 < step || done ? 'done' : i + 1 === step ? 'cur' : ''}`} aria-current={i + 1 === step ? 'step' : undefined}><span className="n">{i + 1 < step || done ? '✓' : i + 1}</span>{label}</li>)}</ol>
      {step === 1 && <>{title('Which department do you need?', 'You do not need an account.')}
        <Departments value={department} onPick={d => { if (d.id !== department?.id) { setDepartment(d); setDoctor(null); setDate(''); setSlot(null); } }} />
        {nav('Continue to physician', department)}</>}
      {step === 2 && <>{title('Choose a physician', department.name)}
        <Doctors department={department} value={doctor} onPick={d => { if (d.id !== doctor?.id) { setDoctor(d); setDate(''); setSlot(null); } }} />
        {nav('Continue to date and time', doctor)}</>}
      {step === 3 && <>{title('Pick a date and time', 'Only free times are shown.')}
        {taken && <div className="al warn" role="alert">{taken}</div>}
        <div className="split"><Schedule {...{ department, doctor, date, slot }} onDate={d => { setDate(d); setSlot(null); }} onSlot={s => { setSlot(s); setTaken(''); }} />{summary}</div>
        {nav('Continue to your details', slot)}</>}
      {step === 4 && <>{title('Tell us about the patient', 'Fields marked * are required. This books an appointment only. It does not register you as a patient.')}
        <div className="split"><GuestDetails {...form} onBack={() => go(3)} onDone={() => { setChecked(true); go(5); }} />{summary}</div></>}
      {step === 5 && <>{title('Review your appointment', 'Check the details. You can go back to change anything.')}
        <Card title="Appointment" actions={<button className="btn sm" onClick={() => go(3)}>Change</button>}>
          <Details of={[['Department', department.name], ['Physician', slot.doctor], ['Date', longDate(date)], ['Time', `${clock(slot.time)} (${slot.minutes} minutes)`]]} /></Card>
        <Card title="Your details" actions={<button className="btn sm" onClick={() => go(4)}>Change</button>}>
          <Details of={[['Name', [v.firstName, v.middleName, v.lastName].filter(x => x.trim()).join(' ')], ['Date of birth and sex', `${fullDate(v.dateOfBirth)} (${age(v.dateOfBirth)}), ${readable(v.sex)}`], ['Contact number', v.phone], ['Email', v.email], ['Address', v.address], ['Blood type', v.bloodType],
            ['Visited before', readable(v.visitedBefore)], ...(v.visitedBefore === 'YES' ? [['Patient ID', v.patientIdProvided]] : []), ['Reason for appointment', v.reason], ['Additional notes', v.additionalNotes]]} /></Card>
        <Reminder />
        {save.error && <div className="al bad" role="alert">{save.error.message}</div>}
        {nav(save.isPending ? 'Booking…' : 'Confirm appointment', !save.isPending, book)}</>}
      {step === 6 && <Confirmed done={done} name={[v.firstName, v.middleName, v.lastName].filter(x => x.trim()).join(' ')} heading={heading} />}
    </div>
  );
}

const DAYS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };
const dayNames = days => (days || []).map(d => DAYS[d] || d).join(', ');
const Choice = ({ on, onClick, title, children }) => <button type="button" className={`oc${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}><b>{title}</b>{children}</button>;

function Departments({ value, onPick }) {
  const query = useRecord(['booking', 'departments'], API.BOOKING.DEPARTMENTS);
  return <Loaded query={query}>{list => (list.length ? <div className="pick c3">{list.map(d => <Choice key={d.id} title={d.name} on={value?.id === d.id} onClick={() => onPick(d)}><span className="sub sm">{d.doctors} {d.doctors === 1 ? 'physician' : 'physicians'}</span></Choice>)}</div>
    : <Empty icon="cal" title="Online booking is not open yet" body="No department takes online bookings at the moment. Please ask at the front desk." />)}</Loaded>;
}

function Doctors({ department, value, onPick }) {
  const query = useRecord(['booking', 'doctors', department.id], API.BOOKING.DOCTORS(department.id));
  return <Loaded query={query}>{list => (list.length ? <div className="pick c3">
    <Choice title="Any available physician" on={value?.id === ''} onClick={() => onPick({ id: '', name: 'Any available physician' })}>
      <span className="sub sm">See the free times of every physician in {department.name}.</span>
      <div className="dsch sub sm">Days: {dayNames(Object.keys(DAYS).filter(d => list.some(x => (x.days || []).includes(d)))) || '—'}</div>
    </Choice>
    {list.map(d => <Choice key={d.id} title={d.name} on={value?.id === d.id} onClick={() => onPick(d)}>
      <span className="sub sm">{[d.specialty, d.department].filter(Boolean).join(' · ')}</span>
      <div className="dsch sub sm">Days: {dayNames(d.days) || '—'}</div>
    </Choice>)}</div>
    : <Empty icon="steth" title="No physicians available" body="Go back and choose another department." />)}</Loaded>;
}

function Schedule({ department, doctor, date, slot, onDate, onSlot }) {
  const today = todayInput(); const thisMonth = today.slice(0, 7); const [month, setMonth] = useState((date || today).slice(0, 7));
  const fresh = { staleTime: 0 };
  const days = useRecord(['booking', 'days', department.id, doctor.id, month], withQuery(API.BOOKING.DAYS(department.id), { doctorId: doctor.id, month }), true, fresh);
  const slots = useRecord(['booking', 'slots', department.id, doctor.id, date], withQuery(API.BOOKING.SLOTS(department.id), { doctorId: doctor.id, date }), Boolean(date), fresh);
  const [y, m] = month.split('-').map(Number); const blanks = new Date(y, m - 1, 1).getDay(); const count = new Date(y, m, 0).getDate();
  const open = Object.fromEntries((days.data?.days || []).map(d => [d.date, d.open])); const last = days.data?.lastDate;
  const day = n => {
    const d = `${month}-${String(n).padStart(2, '0')}`; const free = open[d] === true; const state = d === date ? 'selected' : free ? 'available' : open[d] === false ? 'fully booked' : d < today ? 'past date' : 'no clinic';
    return <button key={d} type="button" disabled={!free} aria-pressed={d === date} aria-label={`${longDate(d)}, ${state}`} className={`d${free ? ' ok' : open[d] === false ? ' bk' : ''}${d === date ? ' sel' : ''}${d === today ? ' today' : ''}`} onClick={() => onDate(d)}>{n}</button>;
  };
  return (
    <div className="stack">
      <Card title={MONTH.format(new Date(y, m - 1, 1))} actions={<>
        <button className="ib sm" aria-label="Previous month" disabled={month <= thisMonth} onClick={() => setMonth(nextMonth(month, -1))}><span className="flip"><Icon n="arrow" s /></span></button>
        <button className="ib sm" aria-label="Next month" disabled={!last || nextMonth(month, 1) > last.slice(0, 7)} onClick={() => setMonth(nextMonth(month, 1))}><Icon n="arrow" s /></button></>}>
        <Loaded query={days}>{data => <div className="col">
          <div className="mc">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span key={d} className="dw">{d}</span>)}{Array.from({ length: blanks }, (_, i) => <span key={i} />)}{Array.from({ length: count }, (_, i) => day(i + 1))}</div>
          {data.days.some(d => d.open) ? <div className="legend"><span><i className="sw ok" />Available</span><span><i className="sw bk" />Fully booked</span><span><i className="sw" />No clinic or past date</span></div>
            : <div className="al warn">No free dates this month. Try the next month or another physician.</div>}</div>}</Loaded>
      </Card>
      {date && <Card title={`Free times on ${longDate(date)}`}>
        <Loaded query={slots}>{list => (list.length ? <div className="slots">{list.map(s => <button type="button" key={s.time} aria-pressed={slot?.time === s.time} className={`slot${slot?.time === s.time ? ' on' : ''}`} onClick={() => onSlot(s)}>{clock(s.time)}{!doctor.id && <small>{s.doctor}</small>}</button>)}</div>
          : <Empty icon="cal" title="No free times left on this date" body="Pick another date." />)}</Loaded></Card>}
    </div>
  );
}

const Summary = ({ department, doctor, date, slot }) => <aside className="card cp sum"><h2 className="h2">Your appointment</h2>
  <Details cols="c1" of={[['Department', department?.name], ['Physician', slot?.doctor || doctor?.name], ['Date', date && longDate(date)], ['Time', slot && `${clock(slot.time)} (${slot.minutes} minutes)`]]} /></aside>;

const Reminder = () => <div className="al warn"><Icon n="info" /><div><b>Bring a valid ID and arrive early</b><div className="sm">Please be at the front desk 15 to 20 minutes before your time, with your reference number.</div></div></div>;

function GuestDetails({ v, setV, set, err, setErr, onBack, onDone }) {
  const form = useRef(null);
  const submit = ev => {
    ev.preventDefault();
    const e = nameErrors(v);
    if (!v.dateOfBirth) e.dateOfBirth = 'Enter the date of birth'; else if (v.dateOfBirth > todayInput() || v.dateOfBirth < '1900-01-01') e.dateOfBirth = 'Check the date of birth';
    if (!v.sex) e.sex = 'Choose one';
    if (!/^[0-9+() -]{7,30}$/.test(v.phone.trim())) e.phone = 'Enter a valid contact number';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address';
    if (!v.visitedBefore) e.visitedBefore = 'Choose one';
    if (!v.agree) e.agree = 'Your agreement is needed to book';
    setErr(e);
    if (Object.keys(e).length) setTimeout(() => form.current?.querySelector('.err input, .err select, .err textarea')?.focus()); else onDone();
  };
  const text = (k, label, attrs, more) => <Field label={label} error={err[k]} {...more}><input className="in" maxLength={100} value={v[k]} onChange={set(k)} {...attrs} /></Field>;
  const list = (k, label, options, more) => <Field label={label} error={err[k]} {...more}><select className="in" value={v[k]} onChange={set(k)}><option value="">{more?.req ? 'Select…' : 'Not known'}</option>{options.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></Field>;
  const area = (k, label) => <Field label={label} error={err[k]}><textarea className="in" maxLength={1000} value={v[k]} onChange={set(k)} /></Field>;
  return (
    <form className="card cp stack" ref={form} onSubmit={submit} noValidate>
      <h2 className="h2">Personal information</h2>
      <div className="fg">
        {text('firstName', 'First name', { autoComplete: 'given-name' }, { req: true })}{text('middleName', 'Middle name (optional)', { autoComplete: 'additional-name' })}{text('lastName', 'Last name', { autoComplete: 'family-name' }, { req: true })}
        {text('dateOfBirth', 'Date of birth', { type: 'date', max: todayInput(), min: '1900-01-01', autoComplete: 'bday' }, { req: true })}{list('sex', 'Sex', SEX, { req: true })}{text('phone', 'Contact number', { type: 'tel', maxLength: 30, autoComplete: 'tel' }, { req: true })}
        {text('email', 'Email address', { type: 'email', maxLength: 150, autoComplete: 'email' }, { req: true })}{list('bloodType', 'Blood type (optional)', BLOOD_TYPES)}{text('address', 'Address (optional)', { maxLength: 255, autoComplete: 'street-address' }, { full: true })}
      </div>
      <h2 className="h2">About your visit</h2>
      <div className="fg c2">{area('reason', 'Reason for appointment (optional)')}{area('additionalNotes', 'Additional notes (optional)')}</div>
      <fieldset className={`f${err.visitedBefore ? ' err' : ''}`}><legend className="lab">Have you visited this hospital before?<span className="req"> *</span></legend>
        <div className="row">{VISITED_BEFORE.map(([x, l]) => <label key={x} className={`radio${v.visitedBefore === x ? ' on' : ''}`}><input type="radio" name="visitedBefore" value={x} checked={v.visitedBefore === x} onChange={set('visitedBefore')} />{l}</label>)}</div>
        {err.visitedBefore && <span className="em">⚠ {err.visitedBefore}</span>}</fieldset>
      {v.visitedBefore === 'YES' && <div className="fg c2">{text('patientIdProvided', 'Patient ID (optional)', { maxLength: 50 }, { hint: 'If you do not have it, leave it blank. You can still book.' })}</div>}
      <div className={`f${err.agree ? ' err' : ''}`}><label className="agree"><input type="checkbox" checked={v.agree} onChange={e => setV({ ...v, agree: e.target.checked })} /><span>I agree that {HOSPITAL_NAME} may use these details to schedule and confirm my appointment.</span></label>
        {err.agree && <span className="em">⚠ {err.agree}</span>}</div>
      <div className="navb"><button type="button" className="btn" onClick={onBack}>Back</button><button className="btn a">Review appointment</button></div>
    </form>
  );
}

function Confirmed({ done, name, heading }) {
  const rows = [['Name', name], ['Physician', done.doctor], ['Department', done.department], ['Date', longDate(done.date)], ['Time', clock(done.time)], ['Status', 'Pending. The front desk will confirm it.']];
  return (
    <section className="card cp stack">
      <div className="row"><span className="ic g lg"><Icon n="check" /></span><div><h1 className="h1" ref={heading} tabIndex={-1}>Your appointment is booked</h1><p className="sub">Save your reference number. You need it at the front desk.</p></div></div>
      <div className="row bookref"><div><div className="sub sm">Reference number</div><b>{done.appointmentNo}</b></div><Badge s={readable(done.status)} /></div>
      <Details of={rows} />
      <Reminder />
      <div className="row noprint"><button className="btn" onClick={() => window.print()}>Print</button><button className="btn" onClick={() => download(done.appointmentNo, rows)}>Download</button><span className="sp" /><Link className="btn a" to="/">Return home</Link></div>
    </section>
  );
}

// Saves the confirmation as a picture, which any phone or computer can open and show at the front desk.
function download(reference, rows) {
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 420 + rows.length * 90; const c = canvas.getContext('2d');
  const write = (text, x, y, font, color) => { c.font = `${font} Inter, system-ui, sans-serif`; c.fillStyle = color; c.fillText(text, x, y, canvas.width - x - 60); };
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#F28C28'; c.fillRect(0, 0, canvas.width, 12);
  write(HOSPITAL_NAME, 60, 90, '600 34px', '#64748B'); write('Appointment confirmation', 60, 150, '700 46px', '#172B4D'); write(reference, 60, 240, '700 60px', '#172B4D');
  rows.forEach(([label, value], i) => { write(label, 60, 330 + i * 90, '500 30px', '#64748B'); write(value, 320, 330 + i * 90, '600 34px', '#172B4D'); });
  write('Bring a valid ID and arrive 15 to 20 minutes early.', 60, canvas.height - 50, '500 30px', '#64748B');
  const link = document.createElement('a'); link.download = `${reference}.png`; link.href = canvas.toDataURL('image/png'); link.click();
}
