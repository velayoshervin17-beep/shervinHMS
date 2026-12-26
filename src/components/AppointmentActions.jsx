import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { clock, fullDate, readable, todayInput } from '../format';
import { CANCELLATION_REASONS, VISIT_TYPES } from '../options';
import { useAppointmentOpd, useChange } from '../queries';
import { useStore } from '../store';
import { ActHead, Badge, Modal, RowMenu } from '../ui';
import FormModal from './FormModal';
import { canStartOpd, opdPath, StartOpdDialog } from './OpdActions';
import RescheduleDialog from './RescheduleDialog';
import SameDay from './SameDay';

export const who = a => a.patientName || a.guestName;
export const appointmentPath = a => `/appointments/${a.id}`;
// RESCHEDULED: moved before a move also confirmed the appointment. Staff still confirm those.
const isWaiting = a => ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status);
const visit = a => `${who(a)} on ${fullDate(a.date)} at ${clock(a.time)} with ${a.doctor}.`;

// What each status change asks first.
const STEPS = {
  CONFIRMED: { label: 'Confirm', title: 'Confirm this appointment?', body: 'The time stays reserved for the patient. The system does not message them.', done: 'Appointment confirmed' },
  CHECKED_IN: { label: 'Check in', title: 'Check in this patient?', body: 'Do this when the patient is at the front desk. The doctor then sees that they arrived. A checked-in appointment cannot be moved or cancelled.', done: 'Patient checked in' },
  COMPLETED: { label: 'Mark completed', title: 'Mark this visit completed?', body: 'Do this when the visit has ended. It cannot be undone.', done: 'Visit completed' },
  NO_SHOW: { label: 'No show', title: 'Mark as no show?', body: 'Do this when the patient did not come. You can still reschedule the appointment later.', done: 'Marked as no show', danger: true },
};

// What this user may do now, as [label, what to ask, danger]. The first one is the usual next step.
export function actionsFor(a, { user, can }) {
  const started = new Date(`${a.date}T${a.time}`) <= new Date(); const step = (status, ok) => (ok ? [[STEPS[status].label, status, STEPS[status].danger]] : []);
  // A doctor who may only view appointments still ends their own visits.
  if (!can('APPOINTMENTS', 'WRITE')) return step('COMPLETED', a.status === 'CHECKED_IN' && user.doctorProfileId === a.doctorProfileId);
  return [
    ...step('CONFIRMED', ['PENDING', 'RESCHEDULED'].includes(a.status)),
    ...step('CHECKED_IN', ['CONFIRMED', 'RESCHEDULED'].includes(a.status) && a.date === todayInput()),
    ...step('COMPLETED', a.status === 'CHECKED_IN'),
    ...(isWaiting(a) || a.status === 'NO_SHOW' ? [['Reschedule', 'move']] : []),
    ...(isWaiting(a) ? [['Edit', 'edit']] : []),
    ...step('NO_SHOW', isWaiting(a) && started),
    ...(isWaiting(a) ? [['Cancel appointment', 'cancel', true]] : []),
  ];
}

function StepDialog({ appointment: a, status, onClose }) {
  const { toast } = useStore(); const { can } = useAuth(); const step = STEPS[status];
  const request = can('APPOINTMENTS', 'WRITE') ? { path: API.APPOINTMENTS.STATUS(a.id), method: 'PATCH', body: { status } } : { path: API.APPOINTMENTS.COMPLETE(a.id) };
  const change = useChange({ onSuccess: () => { toast(step.done, a.appointmentNo); onClose(); } });
  return (
    <Modal title={step.title} sub={a.appointmentNo} size="narrow" escape onClose={onClose} footer={<><button className="btn" onClick={onClose}>Go back</button>
      <button className={`btn ${step.danger ? 'dd' : 'p'}`} disabled={change.isPending} onClick={() => change.mutate(request)}>{step.label}</button></>}>
      <div><b>{visit(a)}</b></div><div className="sub">{step.body}</div>
      {status === 'CONFIRMED' && <SameDay date={a.date} appointmentId={a.id} />}
      {change.error && <div className="al bad" role="alert">{change.error.message}</div>}
    </Modal>
  );
}

// The dialog of one action. ask is the second value of an entry from actionsFor.
export function AppointmentAction({ appointment: a, ask, onClose }) {
  if (ask === 'opd') return <StartOpdDialog appointment={a} onClose={onClose} />;
  if (ask === 'move') return <RescheduleDialog appointment={a} name={who(a)} onClose={onClose} onSaved={onClose} />;
  if (ask === 'edit') return <FormModal title="Edit appointment" sub={`${a.appointmentNo} · ${who(a)}. To change the doctor, date or time, reschedule it instead.`} saveLabel="Save changes" done="Appointment updated" onClose={onClose}
    initial={{ type: a.type, reason: a.reason, additionalNotes: a.additionalNotes }}
    fields={[{ k: 'type', label: 'Visit type', req: true, options: VISIT_TYPES }, { k: 'reason', label: 'Reason for visit', req: a.source === 'FRONT_DESK', type: 'area', full: true, maxLength: 1000 }, { k: 'additionalNotes', label: 'Additional notes', type: 'area', full: true, maxLength: 1000 }]}
    toRequest={body => ({ path: API.APPOINTMENTS.DETAIL(a.id), method: 'PUT', body })} />;
  if (ask !== 'cancel') return <StepDialog appointment={a} status={ask} onClose={onClose} />;
  return <FormModal title={`Cancel ${a.appointmentNo}?`} sub={`${visit(a)} The time becomes free for someone else. A cancelled appointment cannot be opened again.`}
    saveLabel="Cancel appointment" closeLabel="Keep appointment" danger done="Appointment cancelled" onClose={onClose}
    fields={[{ k: 'cancellationReason', label: 'Reason for cancelling', req: true, options: CANCELLATION_REASONS, full: true }, { k: 'cancellationNote', label: 'Note', type: 'area', full: true, maxLength: 500, hint: 'Required when the reason is Other' }]}
    check={v => (v.cancellationReason === 'OTHER' && !v.cancellationNote?.trim() ? { cancellationNote: 'Describe the reason' } : {})}
    toRequest={body => ({ path: API.APPOINTMENTS.STATUS(a.id), method: 'PATCH', body: { status: 'CANCELLED', ...body } })} />;
}

export const GuestTag = ({ a }) => (a.patientId ? null : <span className="bd guest">Guest</span>);
export const StatusCell = ({ a }) => <><Badge s={readable(a.status)} />{a.rescheduleCount > 0 && <div className="sub sm">Rescheduled{a.rescheduleCount > 1 && ` ×${a.rescheduleCount}`}</div>}{a.doctorAway && <div><span className="bd pending">Doctor on leave</span></div>}</>;

function AppointmentRow({ a, onAsk }) {
  const auth = useAuth(); const nav = useNavigate();
  const visit = useAppointmentOpd(a.id, a.status === 'CHECKED_IN' && Boolean(a.patientId) && auth.can('OUTPATIENT_VISITS', 'VIEW'));
  const opd = visit ? [['Open OPD visit', () => nav(opdPath(visit))]]
    : canStartOpd(a, auth.can) ? [['Start OPD visit', () => onAsk(a, 'opd')]] : [];
  return <tr className="clk" onClick={() => nav(appointmentPath(a))}><td className="ref"><Link to={appointmentPath(a)} onClick={e => e.stopPropagation()}>{a.appointmentNo}</Link><div className="sub src">{readable(a.source)}</div></td><td>{fullDate(a.date)}</td><td className="nm">{clock(a.time)}</td>
    <td className="nm">{who(a)} <GuestTag a={a} /><div className="sub sm">{[a.patientNo, a.patientPhone || a.guestPhone].filter(Boolean).join(' · ')}</div></td><td>{a.doctor}<div className="sub sm">{a.department}</div></td>
    <td className="wrap-t">{readable(a.type)}{a.reason && <div className="sub sm clip">{a.reason}</div>}</td><td><StatusCell a={a} /></td>
    <td className="act"><RowMenu label={`Actions for ${a.appointmentNo}`} items={[['View appointment', () => nav(appointmentPath(a))], ...opd, ...actionsFor(a, auth).map(([label, ask, danger]) => [label, () => onAsk(a, ask), danger])]} /></td>
  </tr>;
}

export function AppointmentTable({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="tw"><table className="tbl"><thead><tr><th>Appointment</th><th>Date</th><th>Time</th><th>Patient</th><th>Doctor</th><th>Visit</th><th>Status</th><ActHead /></tr></thead><tbody>
        {items.map(a => <AppointmentRow key={a.id} a={a} onAsk={(a, ask) => setOpen({ a, ask })} />)}
      </tbody></table></div>
      {open && <AppointmentAction appointment={open.a} ask={open.ask} onClose={() => setOpen(null)} />}
    </>
  );
}
