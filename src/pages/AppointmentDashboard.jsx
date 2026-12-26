import { Link } from 'react-router-dom';
import { fullDate, todayInput } from '../format';
import { useAppointments } from '../queries';
import { AppointmentTable } from '../components/AppointmentActions';
import { AppointmentTotals, total, useMonthAhead } from '../components/AppointmentTotals';
import { Card, Empty, Icon, Loaded, PageHead, Stat } from '../ui';

const Task = ({ to, icon, title, body }) => <Link className="task" to={to}><span className="ic navy"><Icon n={icon} s /></span><span><b>{title}</b><span className="sub sm">{body}</span></span></Link>;
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

// For staff who book, confirm and check in patients.
export default function AppointmentDashboard() {
  const today = todayInput(); const counts = useMonthAhead(); const todays = useAppointments({ date: today, size: 8 });
  const pending = useAppointments({ from: today, status: 'PENDING', size: 1 }).data?.totalItems; const unlinked = useAppointments({ date: today, status: 'CHECKED_IN', unlinked: true, size: 1 }).data?.totalItems;
  const byDepartment = Object.entries((counts.data || []).filter(c => c.date === today && c.status !== 'CANCELLED').reduce((all, c) => ({ ...all, [c.department || 'No department']: (all[c.department || 'No department'] || 0) + c.count }), {})).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...byDepartment.map(([, n]) => n)); const todayTotal = counts.data && total(counts.data, c => c.date === today);
  return (
    <>
      <PageHead title="Appointment dashboard" sub={fullDate(today)}><Link className="btn" to="/appointments/calendar">Calendar</Link><Link className="btn p" to="/appointments/book"><Icon n="plus" s />Book appointment</Link></PageHead>
      <AppointmentTotals query={counts}><Stat label="To confirm" value={pending ?? '—'} icon="clock" tone="o" note="From today on" /></AppointmentTotals>
      <div className="grid2">
        <Card title="Needs attention">{pending === undefined || unlinked === undefined ? <div className="loading">Loading…</div> : pending + unlinked === 0 ? <Empty icon="check" title="Nothing needs attention" /> : <div className="col">
          {pending > 0 && <Task to={`/appointments?from=${today}&to=&status=PENDING`} icon="clock" title={many(pending, 'appointment to confirm', 'appointments to confirm')} body="Check the details, then confirm them" />}
          {unlinked > 0 && <Task to={`/appointments?from=${today}&to=${today}&status=CHECKED_IN&unlinked=true`} icon="user" title={many(unlinked, 'checked-in guest without a patient record', 'checked-in guests without a patient record')} body="Link or create their record" />}</div>}</Card>
        <Card title="Today by department"><Loaded query={counts}>{() => (byDepartment.length ? <div className="col">{byDepartment.map(([name, n]) => <div key={name}><div className="row"><span>{name}</span><span className="sp" /><b>{n}</b></div><div className="occ"><i style={{ width: `${n / most * 100}%`, background: 'var(--navy)' }} /></div></div>)}</div> : <Empty icon="cal" title="No appointments today" />)}</Loaded></Card>
      </div>
      <Card title="Today's appointments" sub={todayTotal > 8 ? `First 8 of ${todayTotal}, by time` : 'By time'} pad={false} actions={<Link className="btn g sm" to={`/appointments?from=${today}&to=${today}`}>View all</Link>}>
        <Loaded query={todays}>{({ items }) => (items.length ? <AppointmentTable items={items} /> : <Empty icon="cal" title="No appointments today" action={<Link className="btn" to="/appointments/book">Book appointment</Link>} />)}</Loaded>
      </Card>
    </>
  );
}
