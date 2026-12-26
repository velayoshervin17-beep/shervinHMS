import { useId, useState } from 'react';
import { API } from '../constant';
import { RESCHEDULE_REASONS } from '../options';
import { clock, fullDate, todayInput } from '../format';
import { useChange, useDoctors, useRecord, withQuery } from '../queries';
import { useStore } from '../store';
import { DoctorAway, useDoctorLeave } from './DoctorAway';
import SameDay from './SameDay';
import { Empty, Field, Loaded, Modal } from '../ui';

// Moves an appointment to another free time, with the same doctor or another one of the department.
export default function RescheduleDialog({ appointment: a, name, onClose, onSaved }) {
  const form = useId(); const { toast } = useStore(); const doctors = useDoctors(); const leaveOf = useDoctorLeave(); const today = todayInput(); const [err, setErr] = useState({});
  const [v, setV] = useState({ doctorId: a.doctorProfileId, date: a.date < today ? today : a.date, time: '', reason: a.doctorAway ? 'DOCTOR_UNAVAILABLE' : '', note: '' });
  const slots = useRecord(['slots', v.doctorId, v.date], withQuery(API.DOCTORS.SLOTS(v.doctorId), { date: v.date }), Boolean(v.date), { staleTime: 0 });
  // The present doctor stays in the list, also when they have no department.
  const choices = (doctors.data || []).filter(d => d.id === a.doctorProfileId || (a.department && d.department === a.department));
  const doctor = choices.find(d => d.id === v.doctorId)?.name || a.doctor;
  const set = (k, more) => e => setV({ ...v, [k]: e.target.value, ...more });
  const save = useChange({
    onSuccess: x => { toast('Appointment rescheduled and confirmed', `${x.appointmentNo} · ${fullDate(x.date)}, ${clock(x.time)}`); onSaved(); },
    // Someone else took the time: choose another one.
    onError: e => { if (e.status === 409) setV(x => ({ ...x, time: '' })); setErr({ form: e.message }); },
  });
  const submit = ev => {
    ev.preventDefault();
    const e = { ...(v.time ? {} : { time: 'Choose a free time' }), ...(v.reason ? {} : { reason: 'Required' }), ...(v.reason === 'OTHER' && !v.note.trim() ? { note: 'Describe the reason' } : {}) };
    setErr(e); if (Object.keys(e).length) return;
    save.mutate({ path: API.APPOINTMENTS.RESCHEDULE(a.id), body: { doctorProfileId: v.doctorId, date: v.date, time: v.time, reason: v.reason, note: v.note.trim() || null } });
  };
  return (
    <Modal title="Reschedule appointment" sub={`${a.appointmentNo} · ${name}`} size="lg" onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Keep current time</button><button className="btn o" form={form} disabled={save.isPending}>Confirm reschedule</button></>}>
      <form id={form} className="col" onSubmit={submit}>
        <div className="grid2 moves"><div className="now"><div className="lab">Current schedule</div><b>{fullDate(a.date)}, {clock(a.time)}</b><div className="sub sm">{a.doctor}</div></div>
          <div className="then" aria-live="polite"><div className="lab">New schedule</div><b>{v.date ? fullDate(v.date) : '—'}{v.time && `, ${clock(v.time)}`}</b><div className="sub sm">{doctor}</div></div></div>
        <div className="fg c2">
          <Field label="New date" req><input type="date" className="in" min={today} value={v.date} onChange={set('date', { time: '' })} /></Field>
          <Field label="Doctor" hint={a.department && `Doctors of ${a.department}`}><select className="in" value={v.doctorId} onChange={e => setV({ ...v, doctorId: Number(e.target.value), time: '' })}>
            {!choices.some(d => d.id === a.doctorProfileId) && <option value={a.doctorProfileId}>{a.doctor}</option>}{choices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></div>
        <div><div className="lab">Free times <span className="req">*</span></div>
          {v.date && <Loaded query={slots}>{list => (list.length ? <div className="slots scroll">{list.map(({ time }) => <button type="button" key={time} aria-pressed={v.time === time} className={`slot${v.time === time ? ' on' : ''}`} onClick={() => setV({ ...v, time })}>{clock(time)}</button>)}</div>
            : leaveOf(v.doctorId, v.date) ? <DoctorAway name={doctor} leave={leaveOf(v.doctorId, v.date)} onPick={date => setV({ ...v, date, time: '' })} />
            : <Empty icon="cal" title="No free times on this date" body="The doctor has no schedule that day, or every time is taken. Pick another date or doctor." />)}</Loaded>}
          {err.time && !v.time && <div className="f err" role="alert"><span className="em">⚠ {err.time}</span></div>}</div>
        <SameDay date={v.date} appointmentId={a.id} />
        <Field label="Reason for rescheduling" req error={err.reason}><select className="in" value={v.reason} onChange={set('reason')}><option value="">Select…</option>{RESCHEDULE_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Note" error={err.note} hint="Required when the reason is Other"><textarea className="in" maxLength={500} value={v.note} onChange={set('note')} /></Field>
        <div className="al info">The appointment is confirmed at the new time. The reference number stays the same, and the current time becomes free for someone else. Tell the patient about the new time: the system does not message them.</div>
        {err.form && <div className="al bad" role="alert">{err.form}</div>}
      </form>
    </Modal>
  );
}
