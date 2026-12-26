import { API } from '../constant';
import { clock, fullDate, readable } from '../format';
import { useRecord, withQuery } from '../queries';
import { Icon } from '../ui';

// Warns staff that this person already has an appointment that day. They can still go on.
// Give patientId, or appointmentId for an appointment that exists.
export default function SameDay({ date, patientId, appointmentId }) {
  const { data } = useRecord(['appointments', 'same-day', date, patientId, appointmentId], withQuery(API.APPOINTMENTS.SAME_DAY, { date, patientId, appointmentId }), Boolean(date && (patientId || appointmentId)));
  if (!data?.length) return null;
  return <div className="al warn" role="status"><Icon n="alert" /><div><b>This person already has {data.length === 1 ? 'an appointment' : `${data.length} appointments`} on {fullDate(date)}</b>
    {data.map(a => <div key={a.id}>{clock(a.time)} with {a.doctor} · {a.appointmentNo} · {readable(a.status)}</div>)}<div>You can still continue if both are needed.</div></div></div>;
}
