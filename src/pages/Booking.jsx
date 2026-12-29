import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { API, HOSPITAL_NAME } from '../constant';
import { age, clock, fullDate, readable, todayInput } from '../format';
import { nameErrors } from '../names';
import { BLOOD_TYPES, SEX, VISITED_BEFORE } from '../options';
import { newClient, useChange, useRecord, withQuery } from '../queries';
import { Details, Empty, Field, Icon, Loaded, useForm } from '../ui';


const STEPS = ['Doctor', 'Date & time', 'Details', 'Confirm'];
const NO_DETAILS = { firstName: '', middleName: '', lastName: '', dateOfBirth: '', sex: '', phone: '', email: '', address: '', bloodType: '', reason: '', additionalNotes: '', visitedBefore: '', patientIdProvided: '', agree: false };
const LONG_DATE = new Intl.DateTimeFormat('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const DAYS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };
const DAY_ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const asDate = day => new Date(`${day}T00:00`);
const longDate = day => LONG_DATE.format(asDate(day));
const nextMonth = (month, by) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const fmtDays = days => DAY_ORDER.filter(d => (days || []).includes(d)).map(d => DAYS[d]).join(' • ');
const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';

export default function Booking() {
  const [client] = useState(newClient);
  return <QueryClientProvider client={client}><BookingFlow /></QueryClientProvider>;
}

function BookingFlow() {
  const [sp, setSp] = useSearchParams();
  const heading = useRef(null);
  const [department, setDepartment] = useState(null);
  const [doctor, setDoctor] = useState(null); // {id:''} = any
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState(null);
  const [done, setDone] = useState(null);
  const [taken, setTaken] = useState('');
  const [detailErr, setDetailErr] = useState('');
  const [detailsOk, setDetailsOk] = useState(false);
  const form = useForm(NO_DETAILS);
  const { v, setErr } = form;

  const ready = (!department || !doctor) ? 1 : !slot ? 2 : detailsOk ? 4 : 3;
  const step = done ? 4 : Math.min(Math.max(Number(sp.get('step')) || 1, 1), ready);
  const go = (n, options) => setSp(n === 1 ? {} : { step: n }, options);
  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [step]);

  const save = useChange({
    onSuccess: x => { setDone(x); go(4, { replace: true }); },
    onError: e => {
      if (e.status === 409) { setDetailsOk(false); setSlot(null); setTaken(`${clock(slot.time)} on ${fullDate(date)} was just taken. Your details are kept. Choose another time.`); go(2); }
      if (e.status === 400 && e.errors?.length) { setDetailsOk(false); setErr(Object.fromEntries(e.errors.map(x => [x.field, 'Check this answer']))); setDetailErr('Please fix the highlighted fields.'); go(3); }
    },
  });

  const book = () => save.mutate({
    path: API.BOOKING.APPOINTMENTS,
    body: { ...Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'agree').map(([k, x]) => [k, typeof x === 'string' ? (x.trim() || null) : x])), doctorProfileId: slot.doctorProfileId, date, time: slot.time, patientIdProvided: (v.visitedBefore === 'YES' && v.patientIdProvided.trim()) || null },
  });

  const next = () => {
    setDetailErr('');
    if (step === 1) return go(2);
    if (step === 2) return go(3);
    if (step === 3) {
      const e = validateDetails(v);
      setErr(e);
      if (Object.keys(e).length) {
        setDetailsOk(false);
        setDetailErr('Please complete the required fields and confirm consent before reviewing.');
        window.requestAnimationFrame(() => document.querySelector('.bk4-main .err input, .bk4-main .err select, .bk4-main .err textarea, .bk4-consent-err input')?.focus());
        return;
      }
      setDetailsOk(true);
      go(4);
    }
  };

  const title = (text, sub) => <div className="bk4-head"><div className="bk4-stepbadge" aria-label={`Step ${step} of 4`}><span className="bk4-stepbadge-dot" aria-hidden="true" />Step {step} of 4<span className="bk4-stepbadge-name">{STEPS[step - 1]}</span></div><p className="bk4-kicker">ShervinHMS</p><h1 className="bk4-title" ref={heading} tabIndex={-1}>{text}</h1>{sub && <p className="bk4-sub">{sub}</p>}</div>;

  return (
    <div className="wrap book bk4">


      <div className="bk4-layout">
        <section className="bk4-main">
          {step === 1 && <>
            {title('Choose your doctor', 'Select a department, then pick a physician. You do not need an account to book.')}
            <DoctorStep department={department} doctor={doctor}
              onDepartment={d => { if (d.id !== department?.id) { setDepartment(d); setDoctor(null); setDate(''); setSlot(null); } }}
              onDoctor={d => { if (d.id !== doctor?.id) { setDoctor(d); setDate(''); setSlot(null); } }} />
          </>}

          {step === 2 && <>
            {title('Pick a date & time', `Available clinic times for ${doctor?.id === '' ? `any physician in ${department.name}` : doctor.name}.`)}
            {taken && <div className="al warn" role="alert" style={{ marginBottom: 14 }}>{taken}</div>}
            <Schedule department={department} doctor={doctor} date={date} slot={slot} onDate={d => { setDate(d); setSlot(null); }} onSlot={s => { setSlot(s); setTaken(''); }} />
          </>}

          {step === 3 && <>
            {title('Patient details', 'Only the essentials are required now. Optional medical info can be added below.')}
            <GuestDetails form={form} />
            {detailErr && <div className="al bad" role="alert" style={{ marginTop: 14 }}>{detailErr}</div>}
          </>}

          {step === 4 && <>
            {title(done ? 'Appointment confirmed' : 'Review & confirm', done ? 'Your booking has been saved. Keep your reference number for the front desk.' : 'Check the details below before confirming your appointment.')}
            {done
              ? <Confirmed done={done} name={patientName(v)} heading={heading} />
              : <Review department={department} doctor={doctor} date={date} slot={slot} v={v} onEdit={go} />}
            {save.error && <div className="al bad" role="alert" style={{ marginTop: 14 }}>{save.error.message}</div>}
          </>}

          {!done && <div className="bk4-actions">
            {step === 1 ? <Link className="btn" to="/"><Icon n="arrow-left" s /> Back</Link> : <button type="button" className="btn" onClick={() => go(step - 1)}><Icon n="arrow-left" s /> Back</button>}
            <span className="sp" />
            {step < 4 ? <button type="button" className="btn a" disabled={(step === 1 && !(department && doctor)) || (step === 2 && !slot)} onClick={next}>{step === 3 ? <>Review appointment <Icon n="arrow-right" s /></> : <>Continue <Icon n="arrow-right" s /></>}</button>
              : <button type="button" className="btn a" disabled={save.isPending} onClick={book}>{save.isPending ? 'Booking…' : <><Icon n="check" s /> Confirm booking</>}</button>}
          </div>}
        </section>

        <aside className="bk4-side">
          <Summary department={department} doctor={doctor} date={date} slot={slot} v={v} done={done} step={step} />
        </aside>
      </div>
    </div>
  );
}
function DoctorStep({ department, doctor, onDepartment, onDoctor }) {
  const depts = useRecord(['booking', 'departments'], API.BOOKING.DEPARTMENTS);
  return <div className="col" style={{ gap: 18 }}>
    <div>
      <div className="bk4-label">Department</div>
      <Loaded query={depts}>{list => (list.length ? <div className="bk4-depts" role="radiogroup" aria-label="Department">
        {list.map(d => <button key={d.id} type="button" aria-pressed={department?.id === d.id} className={`bk4-dept${department?.id === d.id ? ' on' : ''}`} onClick={() => onDepartment(d)}>
          <span className="bk4-dept-name">{d.name}</span><span className="bk4-dept-count">{d.doctors}</span>
        </button>)}
      </div> : <Empty icon="cal" title="Online booking is not open yet" body="No department takes online bookings at the moment. Please ask at the front desk." />)}</Loaded>
    </div>

    <div>
      <div className="bk4-label">Physician</div>
      {!department
        ? <div className="bk4-placeholder"><Icon n="steth" /><span>Select a department to see available physicians.</span></div>
        : <Doctors department={department} value={doctor} onPick={onDoctor} />}
    </div>
  </div>;
}

function Doctors({ department, value, onPick }) {
  const query = useRecord(['booking', 'doctors', department.id], API.BOOKING.DOCTORS(department.id));
  return <Loaded query={query}>{list => (list.length ? <div className="bk4-docs">
    <button type="button" aria-pressed={value?.id === ''} className={`bk4-doc any${value?.id === '' ? ' on' : ''}`} onClick={() => onPick({ id: '', name: 'Any available physician' })}>
      <div className="bk4-doc-top">
        <span className="bk4-avatar any"><Icon n="user" s /></span>
        <div className="bk4-doc-id">
          <b>Any available physician</b>
          <span className="sub sm">Earliest available slot in {department.name}</span>
        </div>
        <span className={`bk4-sel ${value?.id === '' ? 'on' : ''}`}>{value?.id === '' ? <><Icon n="check" s /> Selected</> : 'Select'}</span>
      </div>
      <div className="bk4-doc-meta">
        <span className={`bk4-days${DAY_ORDER.some(d => list.some(x => (x.days || []).includes(d))) ? ' ok' : ''}`}>{(() => { const all = DAY_ORDER.filter(d => list.some(x => (x.days || []).includes(d))); return all.length ? <><span className="bk4-days-dot" aria-hidden="true" />{fmtDays(all)}</> : 'No clinic schedule set'; })()}</span>
      </div>
    </button>

    {list.map(d => {
      const on = value?.id === d.id;
      return <button type="button" key={d.id} aria-pressed={on} className={`bk4-doc${on ? ' on' : ''}`} onClick={() => onPick(d)}>
        <div className="bk4-doc-top">
          <span className="bk4-avatar">{initials(d.name)}</span>
          <div className="bk4-doc-id">
            <b>{d.name}</b>
            {d.specialty && <span className="sub sm">{d.specialty}</span>}
          </div>
          <span className={`bk4-sel ${on ? 'on' : ''}`}>{on ? <><Icon n="check" s /> Selected</> : 'Select'}</span>
        </div>
        <div className="bk4-doc-meta">
          {d.department && <span className="bk4-dept-pill">{d.department}</span>}
          <span className={`bk4-days${Array.isArray(d.days) && d.days.length ? ' ok' : ''}`}><Icon n="cal" s /> {Array.isArray(d.days) && d.days.length ? <><span className="bk4-days-dot" aria-hidden="true" />{fmtDays(d.days)}</> : 'Schedule not set'}</span>
        </div>
      </button>;
    })}
  </div> : <Empty icon="steth" title="No physicians available" body="Go back and choose another department." />)}</Loaded>;
}

function Schedule({ department, doctor, date, slot, onDate, onSlot }) {
  const today = todayInput();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState((date || today).slice(0, 7));
  const fresh = { staleTime: 0 };
  const days = useRecord(['booking', 'days', department.id, doctor.id, month], withQuery(API.BOOKING.DAYS(department.id), { doctorId: doctor.id, month }), true, fresh);
  const slots = useRecord(['booking', 'slots', department.id, doctor.id, date], withQuery(API.BOOKING.SLOTS(department.id), { doctorId: doctor.id, date }), Boolean(date), fresh);
  const [y, m] = month.split('-').map(Number);
  const blanks = new Date(y, m - 1, 1).getDay();
  const count = new Date(y, m, 0).getDate();
  const open = Object.fromEntries((days.data?.days || []).map(d => [d.date, d.open]));
  const last = days.data?.lastDate;

  const dayBtn = n => {
    const d = `${month}-${String(n).padStart(2, '0')}`;
    const free = open[d] === true;
    const state = d === date ? 'selected' : free ? 'available' : open[d] === false ? 'fully booked' : d < today ? 'past date' : 'no clinic';
    return <button key={d} type="button" disabled={!free} aria-pressed={d === date} aria-label={`${longDate(d)}, ${state}`}
      className={`bk4-day${free ? ' ok' : open[d] === false ? ' bk' : ''}${d === date ? ' sel' : ''}${d === today ? ' today' : ''}`}
      onClick={() => onDate(d)}>{n}</button>;
  };

  return <div className="bk4-schedule">
    <div className="card cp bk4-cal-card">
      <div className="bk4-cal-head">
        <div>
          <div className="h2" style={{ fontSize: 18 }}>{MONTH.format(new Date(y, m - 1, 1))}</div>
          <div className="sub sm">Select a highlighted clinic day.</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="ib sm" aria-label="Previous month" disabled={month <= thisMonth} onClick={() => setMonth(nextMonth(month, -1))}><Icon n="chevron-left" s /></button>
          <button className="ib sm" aria-label="Next month" disabled={!last || nextMonth(month, 1) > last.slice(0, 7)} onClick={() => setMonth(nextMonth(month, 1))}><Icon n="chevron-right" s /></button>
        </div>
      </div>
      <Loaded query={days}>{data => <div className="col" style={{ gap: 12 }}>
        <div className="bk4-cal">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span key={d} className="bk4-dow">{d}</span>)}{Array.from({ length: blanks }, (_, i) => <span key={i} />)}{Array.from({ length: count }, (_, i) => dayBtn(i + 1))}</div>
        {data.days.some(d => d.open)
          ? <div className="bk4-legend"><span><i className="sw ok" /> Available clinic day</span><span><i className="sw bk" /> Fully booked</span><span><i className="sw" /> Unavailable</span></div>
          : <div className="al warn">No free dates this month. Try the next month.</div>}
      </div>}</Loaded>
    </div>

    <div className="card cp bk4-times-card">
      <div className="bk4-times-head">
        <div className="h2" style={{ fontSize: 18 }}>Free times</div>
        <div className="sub sm">{date ? `on ${longDate(date)}` : 'Select a date to see available times.'}</div>
      </div>
      {!date && <div className="bk4-placeholder soft"><Icon n="clock" /><span>Pick a date on the calendar.</span></div>}
      {date && <Loaded query={slots}>{list => (list.length ? <div className="bk4-slots">{list.map(s => <button type="button" key={s.time} aria-pressed={slot?.time === s.time} className={`bk4-slot${slot?.time === s.time ? ' on' : ''}`} onClick={() => onSlot(s)}>
        <span className="bk4-slot-time">{clock(s.time)}</span>
        {!doctor.id && <span className="bk4-slot-doc">{s.doctor}</span>}
      </button>)}</div>
        : <Empty icon="cal" title="No free times left" body="Pick another date." />)}</Loaded>}
    </div>
  </div>;
}
function GuestDetails({ form }) {
  const { v, setV, set, err, setErr } = form;
  const text = (k, label, attrs, more) => <Field label={label} error={err[k]} {...more}><input className="in" maxLength={100} value={v[k]} onChange={set(k)} {...attrs} /></Field>;
  const list = (k, label, options, more) => <Field label={label} error={err[k]} {...more}><select className="in" value={v[k]} onChange={set(k)}><option value="">{more?.req ? 'Select...' : 'Not known'}</option>{options.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></Field>;
  const area = (k, label, more) => <Field label={label} error={err[k]} {...more}><textarea className="in" maxLength={1000} value={v[k]} onChange={set(k)} /></Field>;

  return <div className="col" style={{ gap: 16 }}>
    <div className="card cp">
      <div className="bk4-block-head"><h2 className="h2" style={{ fontSize: 18 }}>Personal information</h2><p className="sub sm">Fields marked * are required.</p></div>
      <div className="fg">
        {text('firstName', 'First name', { autoComplete: 'given-name' }, { req: true })}
        {text('middleName', 'Middle name', { autoComplete: 'additional-name' })}
        {text('lastName', 'Last name', { autoComplete: 'family-name' }, { req: true })}
        {text('dateOfBirth', 'Date of birth', { type: 'date', max: todayInput(), min: '1900-01-01', autoComplete: 'bday' }, { req: true })}
        {list('sex', 'Sex', SEX, { req: true })}
        {list('bloodType', 'Blood type', BLOOD_TYPES)}
        <Field label="Contact number" req error={err.phone}><div className="bk4-input-ic"><Icon n="phone" s /><input className="in" type="tel" maxLength={30} autoComplete="tel" value={v.phone} onChange={set('phone')} /></div></Field>
        <Field label="Email address" req error={err.email}><div className="bk4-input-ic"><Icon n="mail" s /><input className="in" type="email" maxLength={150} autoComplete="email" value={v.email} onChange={set('email')} /></div></Field>
        {text('address', 'Home address', { maxLength: 255, autoComplete: 'street-address' }, { full: true })}
      </div>
    </div>

    <div className="card cp">
      <div className="bk4-block-head"><h2 className="h2" style={{ fontSize: 18 }}>Visit details</h2><p className="sub sm">Tell us why you are visiting so the clinic can prepare.</p></div>
      <div className="fg c2">
        {area('reason', 'Reason for appointment', { req: true, full: true })}
        {area('additionalNotes', 'Additional notes', { full: true })}
        <fieldset className={`f full${err.visitedBefore ? ' err' : ''}`}>
          <legend className="lab">Have you visited this hospital before?<span className="req"> *</span></legend>
          <div className="row" style={{ flexWrap: 'wrap' }}>{VISITED_BEFORE.map(([x, l]) => <label key={x} className={`radio${v.visitedBefore === x ? ' on' : ''}`}><input type="radio" name="visitedBefore" value={x} checked={v.visitedBefore === x} onChange={set('visitedBefore')} />{l}</label>)}</div>
          {err.visitedBefore && <span className="em">! {err.visitedBefore}</span>}
        </fieldset>
        {v.visitedBefore === 'YES' && <Field label="Patient ID (optional)" error={err.patientIdProvided} hint="If you do not have it, leave it blank. You can still book."><input className="in" maxLength={50} value={v.patientIdProvided} onChange={set('patientIdProvided')} /></Field>}
      </div>
    </div>

    <div className={`card cp${err.agree ? ' bk4-consent-err' : ''}`}>
      <label className="bk4-consent"><input type="checkbox" checked={v.agree} onChange={e => { setV({ ...v, agree: e.target.checked }); if (err.agree) setErr(p => ({ ...p, agree: '' })); }} />
        <span>I confirm these details are correct and I consent to {HOSPITAL_NAME} using them to schedule and confirm my appointment.</span></label>
      {err.agree && <span className="em" style={{ marginTop: 8, display: 'block' }}>! {err.agree}</span>}
    </div>
  </div>;
}
function Review({ department, doctor, date, slot, v, onEdit }) {
  return <div className="col" style={{ gap: 16 }}>
    <div className="card cp">
      <div className="bk4-block-head row" style={{ justifyContent: 'space-between' }}><h2 className="h2" style={{ fontSize: 18 }}>Appointment details</h2><button type="button" className="btn sm bk4-edit" onClick={() => onEdit(2)}><Icon n="pencil" s /> Edit</button></div>
      <Details of={[['Department', department?.name], ['Physician', slot?.doctor || doctor?.name], ['Date', longDate(date)], ['Time', `${clock(slot.time)} (${slot.minutes} minutes)`]]} />
    </div>
    <div className="card cp">
      <div className="bk4-block-head row" style={{ justifyContent: 'space-between' }}><h2 className="h2" style={{ fontSize: 18 }}>Patient details</h2><button type="button" className="btn sm bk4-edit" onClick={() => onEdit(3)}><Icon n="pencil" s /> Edit</button></div>
      <Details of={patientRows(v)} />
    </div>
    <div className="bk4-note"><Icon n="alert" s /><div><b>Bring a valid government ID and arrive 15 minutes early.</b><div className="sub sm">Please be at the front desk before your time with your reference number.</div></div></div>
  </div>;
}

function Summary({ department, doctor, date, slot, v, done, step }) {
  const sumIcon = k => k === 'Department' ? <Icon n='steth' s /> : k === 'Physician' ? <Icon n='user' s /> : k === 'Date' ? <Icon n='cal' s /> : k === 'Time' ? <Icon n='clock' s /> : <Icon n='user' s />;
  const rows = [
    ['Department', department?.name],
    ['Physician', slot?.doctor || doctor?.name],
    ['Date', date ? longDate(date) : null],
    ['Time', slot ? `${clock(slot.time)}` : null],
    ['Patient', patientName(v) || null],
  ];
  return <div className="card cp bk4-summary">
    <div className="bk4-sum-head"><span className="bk4-sum-ic"><Icon n="cal" s /></span><div><div className="h2" style={{ fontSize: 17 }}>Your appointment</div><div className="sub sm">{done ? 'Confirmed' : `Step ${step} of 4`}</div></div>
      <span className={`bk4-status ${done ? 'ok' : ''}`}>{done ? 'Confirmed' : 'In progress'}</span>
    </div>
    <div className="bk4-sum-rows">{rows.map(([k, val]) => { const on = !done && ((step === 1 && (k === 'Department' || k === 'Physician')) || (step === 2 && (k === 'Date' || k === 'Time')) || (step === 3 && k === 'Patient')); return <div key={k} className={`bk4-sum-row${on ? ' active' : ''}${val ? ' filled' : ''}`}><span className="bk4-sum-k">{sumIcon(k)}{k}</span><b className={val ? '' : 'muted'}>{val || 'Not selected'}</b></div>; })}</div>
    <div className="bk4-sum-foot"><span>Visit type</span><b>Outpatient consultation</b></div>
  </div>;
}

function Confirmed({ done, name }) {
  const rows = [['Reference', done.appointmentNo], ['Name', name], ['Physician', done.doctor], ['Department', done.department], ['Date', longDate(done.date)], ['Time', clock(done.time)], ['Status', 'Pending confirmation']];
  return <div className="card cp bk4-ticket">
    <div className="bk4-ticket-top">
      <span className="bk4-ticket-check"><Icon n="check-circle-2" /></span>
      <div><div className="sub sm">ShervinHMS</div><h2 className="h2" style={{ marginTop: 2 }}>Appointment booked</h2></div>
      <span className="bk4-ref">{done.appointmentNo}</span>
    </div>
    <Details of={rows} />
    <div className="bk4-note" style={{ marginTop: 16 }}><Icon n="alert" s /><div><b>Bring a valid government ID and arrive 15 minutes early.</b><div className="sub sm">Present your reference number at the front desk.</div></div></div>
    <div className="row noprint" style={{ marginTop: 18, flexWrap: 'wrap' }}>
      <button className="btn" onClick={() => window.print()}><Icon n="printer" s /> Print ticket</button>
      <button className="btn" onClick={() => download(done.appointmentNo, rows.filter(([k]) => k !== 'Reference'))}><Icon n="download" s /> Download</button>
      <span className="sp" />
      <Link className="btn a" to="/">Return home</Link>
    </div>
  </div>;
}

function patientName(v) { return [v.firstName, v.middleName, v.lastName].filter(x => (x || '').trim()).join(' '); }
function patientRows(v) {
  const rows = [
    ['Name', patientName(v)], ['Date of birth & sex', v.dateOfBirth ? `${fullDate(v.dateOfBirth)} (${age(v.dateOfBirth)}), ${readable(v.sex)}` : ''],
    ['Contact number', v.phone], ['Email', v.email], ['Address', v.address], ['Blood type', v.bloodType],
    ['Visited before', readable(v.visitedBefore)], ...(v.visitedBefore === 'YES' && v.patientIdProvided ? [['Patient ID', v.patientIdProvided]] : []),
    ['Reason for appointment', v.reason], ['Additional notes', v.additionalNotes],
  ];
  return rows.filter(([, val]) => val);
}
function validateDetails(v) {
  const e = nameErrors(v);
  if (!v.dateOfBirth) e.dateOfBirth = 'Enter the date of birth'; else if (v.dateOfBirth > todayInput() || v.dateOfBirth < '1900-01-01') e.dateOfBirth = 'Check the date of birth';
  if (!v.sex) e.sex = 'Choose one';
  if (!/^[0-9+() -]{7,30}$/.test((v.phone || '').trim())) e.phone = 'Enter a valid contact number';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v.email || '').trim())) e.email = 'Enter a valid email address';
  if (!(v.reason || '').trim()) e.reason = 'Enter the reason for appointment';
  if (!v.visitedBefore) e.visitedBefore = 'Choose one';
  if (!v.agree) e.agree = 'Your agreement is needed to book';
  return e;
}

function download(reference, rows) {
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 420 + rows.length * 90; const c = canvas.getContext('2d');
  const write = (text, x, y, font, color) => { c.font = `${font} Inter, system-ui, sans-serif`; c.fillStyle = color; c.fillText(String(text || '—'), x, y, canvas.width - x - 60); };
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#F28C28'; c.fillRect(0, 0, canvas.width, 12);
  write(HOSPITAL_NAME, 60, 90, '600 34px', '#64748B'); write('Appointment confirmation', 60, 150, '700 46px', '#172B4D'); write(reference, 60, 240, '700 60px', '#172B4D');
  rows.forEach(([label, value], i) => { write(label, 60, 330 + i * 90, '500 30px', '#64748B'); write(value, 320, 330 + i * 90, '600 34px', '#172B4D'); });
  write('Bring a valid ID and arrive 15 to 20 minutes early.', 60, canvas.height - 50, '500 30px', '#64748B');
  const link = document.createElement('a'); link.download = `${reference}.png`; link.href = canvas.toDataURL('image/png'); link.click();
}
