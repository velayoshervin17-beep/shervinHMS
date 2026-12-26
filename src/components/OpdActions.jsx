import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { useAppointmentOpd, useChange } from '../queries';
import { useStore } from '../store';
import { Icon, Modal } from '../ui';

export const opdPath = visit => `/outpatient/${visit.id}`;
export const canStartOpd = (a, can) => a.status === 'CHECKED_IN' && Boolean(a.patientId) && can('OUTPATIENT_VISITS', 'WRITE');

// Starts an OPD visit from a checked-in appointment. Additive: the appointment itself is not changed.
export function StartOpdDialog({ appointment: a, onClose, onSaved }) {
  const { toast } = useStore();
  const start = useChange({ onSuccess: visit => { toast('OPD visit started', visit.visitNo); onSaved?.(visit); onClose(); } });
  return (
    <Modal title="Start an OPD visit?" sub={a.appointmentNo} size="narrow" escape onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Go back</button><button className="btn p" disabled={start.isPending} onClick={() => start.mutate({ path: API.OUTPATIENT_VISITS.LIST, body: { appointmentId: a.id } })}>Start OPD visit</button></>}>
      <div><b>{a.patientName || a.guestName}</b></div>
      <div className="sub">Opens an outpatient visit for this appointment so the doctor can write consultation notes, prescriptions and vital signs. Completing the OPD visit also completes the appointment.</div>
      {start.error && <div className="al bad" role="alert">{start.error.message}</div>}
    </Modal>
  );
}

// A button on the appointment screen: opens the existing OPD visit, or starts one from a checked-in appointment.
export function OpdVisitButton({ appointment: a }) {
  const { can } = useAuth(); const [start, setStart] = useState(false);
  const visit = useAppointmentOpd(a.id, a.status === 'CHECKED_IN' && Boolean(a.patientId) && can('OUTPATIENT_VISITS', 'VIEW'));
  if (visit) return <Link className="btn p" to={opdPath(visit)}><Icon n="steth" s />Open OPD visit</Link>;
  if (!canStartOpd(a, can)) return null;
  return <>
    <button className="btn p" onClick={() => setStart(true)}><Icon n="steth" s />Start OPD visit</button>
    {start && <StartOpdDialog appointment={a} onClose={() => setStart(false)} />}
  </>;
}
