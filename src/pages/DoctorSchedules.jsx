import { useState } from 'react';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { VISIT_LENGTHS, withSaved } from '../options';
import { clock, timeInput } from '../format';
import { useDoctors, useRecord } from '../queries';
import FormModal from '../components/FormModal';
import { Badge, Card, Empty, Icon, Loaded, PageHead, ActHead, RowMenu } from '../ui';

const DAYS = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday' };
const NEW = { MON: true, TUE: true, WED: true, THU: true, FRI: true, slotMinutes: 30, active: true };
const daysOf = s => Object.keys(DAYS).filter(d => s.days.includes(d));

function ScheduleForm({ doctor, schedule, onClose }) {
  const initial = schedule ? { ...schedule, ...Object.fromEntries(schedule.days.map(d => [d, true])), startTime: timeInput(schedule.startTime), endTime: timeInput(schedule.endTime) } : NEW;
  const list = API.DOCTORS.SCHEDULES(doctor.id);
  return <FormModal title={schedule ? 'Edit schedule' : 'Add schedule'} sub={doctor.name} initial={initial} saveLabel="Save schedule" done="Schedule saved" onClose={onClose}
    fields={[{ k: 'startTime', label: 'From', type: 'time', req: true }, { k: 'endTime', label: 'To', type: 'time', req: true }, { k: 'slotMinutes', label: 'Length of each appointment', req: true, options: withSaved(VISIT_LENGTHS, schedule?.slotMinutes) }, { k: 'room', label: 'Room', maxLength: 50 },
      ...Object.entries(DAYS).map(([k, label]) => ({ k, label, type: 'check' })), { k: 'active', label: 'Open for booking', type: 'check' }]}
    note={() => schedule && <div className="al info">Appointments already booked keep their time.</div>}
    check={v => ({ ...(v.startTime && v.endTime && v.endTime <= v.startTime ? { endTime: 'Must be later than From' } : {}), ...(Object.keys(DAYS).some(d => v[d]) ? {} : { form: 'Choose at least one day' }) })}
    toRequest={v => ({ path: schedule ? API.DOCTORS.SCHEDULE(doctor.id, schedule.id) : list, method: schedule ? 'PUT' : 'POST', body: { days: Object.keys(DAYS).filter(d => v[d]), startTime: v.startTime, endTime: v.endTime, slotMinutes: Number(v.slotMinutes), room: v.room, active: Boolean(v.active) } })} />;
}

export default function DoctorSchedules() {
  const { user, can } = useAuth(); const doctors = useDoctors(); const [picked, setPicked] = useState(user.doctorProfileId || ''); const [form, setForm] = useState(null);
  const doctor = doctors.data?.find(d => d.id === Number(picked)) || doctors.data?.[0];
  const query = useRecord(['schedules', doctor?.id], API.DOCTORS.SCHEDULES(doctor?.id), Boolean(doctor));
  const edits = can('APPOINTMENTS', 'MANAGE');
  return (
    <>
      <PageHead title="Doctor schedules" sub="Weekly clinic hours. Appointments can be booked only at these times.">{doctor && <Can module="APPOINTMENTS" action="MANAGE"><button className="btn o" onClick={() => setForm({})}><Icon n="plus" s />Add schedule</button></Can>}</PageHead>
      <Card pad={false}><Loaded query={doctors}>{list => (list.length ? <>
        <div className="flt"><select className="in" aria-label="Doctor" value={doctor.id} onChange={e => setPicked(e.target.value)}>{list.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Days</th><th>Hours</th><th>Each appointment</th><th>Room</th><th>Status</th>{edits && <ActHead />}</tr></thead><tbody>
          {rows.map(s => <tr key={s.id}><td className="nm">{daysOf(s).map(d => DAYS[d].slice(0, 3)).join(', ')}</td><td>{clock(s.startTime)} – {clock(s.endTime)}</td><td>{s.slotMinutes} minutes</td><td>{s.room || '—'}</td><td><Badge s={s.active ? 'Active' : 'Inactive'}>{s.active ? 'Open for booking' : 'Closed'}</Badge></td>{edits && <td className="act"><RowMenu label={`Actions for the ${clock(s.startTime)} schedule`} items={[['Edit', () => setForm({ schedule: s })]]} /></td>}</tr>)}
        </tbody></table></div> : <Empty icon="cal" title="No schedule yet" body={edits ? 'Add one so the front desk can book this doctor.' : 'An administrator adds the schedule. Until then this doctor cannot be booked.'} />)}</Loaded>
      </> : <Empty icon="steth" title="No doctors yet" body="An administrator adds doctors." />)}</Loaded></Card>
      {form && <ScheduleForm doctor={doctor} schedule={form.schedule} onClose={() => setForm(null)} />}
    </>
  );
}
