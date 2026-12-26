import { Link } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { ALERT_CATEGORY, addDays, bedLabel, clock, dayName, fullDate, nowInput, readable, todayInput, weekStart } from '../format';
import { useAlerts, useAppointmentCounts, useAppointments, useRecord, useWards } from '../queries';
import { canOpenPath, findPage } from '../routes';
import { timeAgo } from '../time';
import { AppointmentTotals, total, useMonthAhead } from '../components/AppointmentTotals';
import { GuestTag, appointmentPath, who } from '../components/AppointmentActions';
import { Badge, Card, Empty, Loaded, LoadError, PageHead, Stat } from '../ui';

const TODAY = new Intl.DateTimeFormat('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const greeting = hour => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
// The first three this user may open become buttons.
const SHORTCUTS = ['/doctor', '/nursing/my', '/admin/users', '/wards/manage', '/admin/audit', '/doctor/request', '/admissions/requests', '/admissions/new', '/appointments/dashboard', '/appointments/book', '/nursing/assignments', '/nursing/tasks', '/alerts', '/appointments', '/patients'];

// The backend leaves out the totals this user may not see.
function Totals() {
  const { data, error, refetch } = useRecord(['dashboard'], API.DASHBOARD);
  if (error && !data) return <LoadError error={error} retry={refetch} />;
  const n = key => data?.[key] ?? '—';
  const beds = data?.totalBeds ? `${Math.round(data.occupiedBeds / data.totalBeds * 100)}%` : '—';
  return (
    <div className="stats auto">
      <Can module="ADMISSIONS"><Stat label="Inpatients" value={n('inpatients')} icon="bed" /></Can>
      <Can module="WARDS_BEDS"><Stat label="Bed occupancy" value={beds} icon="grid" tone="t" note={data?.totalBeds != null && `${data.occupiedBeds} of ${data.totalBeds} beds`} /></Can>
      <Can module="APPOINTMENTS"><Stat label="Appointments today" value={n('appointmentsToday')} icon="cal" tone="g" /></Can>
      <Can module="ADMISSION_REQUESTS"><Stat label="Open admission requests" value={n('openAdmissionRequests')} icon="clip" tone="o" /></Can>
      <Can module="PATIENT_ALERTS"><Stat label="Open patient alerts" value={n('openPatientAlerts')} icon="bell" tone="r" /></Can>
    </div>
  );
}

const NoRole = () => <Card><Empty icon="clock" title="Your account has no role yet" body="An administrator chooses your role. After that, your pages appear in the menu." /></Card>;

const all = to => <Link className="btn g sm" to={to}>View all</Link>;

// A doctor sees their own appointments and alerts here, as on the full pages.
function TodaysAppointments({ doctorId }) {
  const query = useAppointments({ date: todayInput(), doctorId, status: ['PENDING', 'CONFIRMED', 'RESCHEDULED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'], size: 6 });
  return (
    <Card title={doctorId ? 'My appointments today' : "Today's appointments"} pad={false} actions={all('/appointments')}>
      <Loaded query={query}>{({ items }) => (items.length ? <div className="tw"><table className="tbl"><thead><tr><th>Time</th><th>Patient</th>{!doctorId && <th>Doctor</th>}<th>Status</th></tr></thead><tbody>
        {items.map(a => <tr key={a.id}><td>{clock(a.time)}</td><td className="nm"><Link to={appointmentPath(a)}>{who(a)}</Link></td>{!doctorId && <td>{a.doctor}</td>}<td><Badge s={readable(a.status)} /></td></tr>)}
      </tbody></table></div> : <Empty icon="cal" title="No appointments today" />)}</Loaded>
    </Card>
  );
}

// The patient who is waiting, otherwise the next one still to come today.
function UpNext({ items }) {
  const now = nowInput().slice(11); const next = items.find(a => a.status === 'CHECKED_IN') || items.find(a => ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status) && a.time >= now);
  if (!next) return <Empty icon="check" title="No one is waiting" body="No more appointments are expected today." />;
  return <div className="col"><div className="row"><b className="h2">{who(next)}</b><GuestTag a={next} /><Badge s={readable(next.status)} /></div><div>{clock(next.time)} · {next.reason || readable(next.type)}</div>
    <div className="row"><Link className="btn p" to={appointmentPath(next)}>View appointment</Link>{next.patientId && <Can module="PATIENTS"><Link className="btn" to={`/patients/${next.patientId}`}>Patient record</Link></Can>}</div></div>;
}

function Week({ counts, doctorId }) {
  const today = todayInput(); const monday = weekStart(today);
  return <div className="col" style={{ gap: 2 }}>{[0, 1, 2, 3, 4, 5, 6].map(i => addDays(monday, i)).map(d => { const n = total(counts, c => c.date === d && c.status !== 'CANCELLED');
    return <Link key={d} className={`wkd${d === today ? ' now' : ''}`} to={`/appointments/calendar?view=day&date=${d}&doctor=${doctorId}`}><span>{dayName(d)}, {fullDate(d)}{d === today && ' · Today'}</span><b>{n || '—'}</b></Link>; })}</div>;
}

// What a doctor needs first: their own totals, the next patient and the week.
function MyDay({ doctorId }) {
  const ahead = useMonthAhead(doctorId); const monday = weekStart(todayInput()); const week = useAppointmentCounts({ from: monday, to: addDays(monday, 6), doctorId }); const todays = useAppointments({ date: todayInput(), doctorId, size: 100 });
  return <><AppointmentTotals query={ahead} mine /><div className="grid2"><Card title="Up next" actions={<Link className="btn g sm" to="/appointments/calendar">Daily schedule</Link>}><Loaded query={todays}>{({ items }) => <UpNext items={items} />}</Loaded></Card>
    <Card title="My week"><Loaded query={week}>{counts => <Week counts={counts} doctorId={doctorId} />}</Loaded></Card></div></>;
}

function OpenAlerts({ doctorId }) {
  const query = useAlerts({ status: ['NEW', 'ACKNOWLEDGED', 'UNDER_REVIEW'], doctorId, size: 6 });
  return (
    <Card title={doctorId ? 'My open patient alerts' : 'Open patient alerts'} pad={false} actions={all('/alerts')}>
      <Loaded query={query}>{({ items }) => (items.length ? <div className="tw"><table className="tbl"><thead><tr><th>Patient</th><th>Alert</th><th>Reported</th><th>Status</th></tr></thead><tbody>
        {items.map(a => <tr key={a.id}><td className="nm wrap-t">{a.patientName}<div className="sub sm">{bedLabel(a.location)}</div></td><td className="wrap-t"><Link to={`/alerts/${a.id}`}>{ALERT_CATEGORY[a.category] || a.category}</Link>{a.urgent && <> <Badge s="Urgent" /></>}</td><td>{timeAgo(a.reportedAt)}</td><td><Badge s={readable(a.status)} /></td></tr>)}
      </tbody></table></div> : <Empty icon="bell" title="No open alerts" />)}</Loaded>
    </Card>
  );
}

function WardOccupancy() {
  return (
    <Card title="Ward occupancy" actions={<Link className="btn g sm" to="/wards">Open bed board</Link>}>
      <Loaded query={useWards()}>{wards => { const active = wards.filter(w => w.active); return active.length ? <div className="grid3">
        {active.map(w => { const pct = w.beds ? Math.round(w.occupied / w.beds * 100) : 0;
          return <Link to={`/wards/${w.id}`} key={w.id} className="col" style={{ gap: 6, color: 'inherit' }}><div className="row"><b>{w.name}</b><span className="sp" /><span className="sub sm">{w.occupied}/{w.beds} · {pct}%</span></div>
            <div className="occ"><i style={{ width: `${pct}%`, background: pct >= 85 ? 'var(--red)' : pct >= 70 ? 'var(--orange-m)' : 'var(--teal)' }} /></div></Link>; })}
      </div> : <Empty icon="bed" title="No wards yet" />; }}</Loaded>
    </Card>
  );
}

export default function Dashboard() {
  const auth = useAuth(); const { user, can } = auth; const now = new Date(); const doctorId = user.doctorProfileId || '';
  const shortcuts = SHORTCUTS.filter(path => canOpenPath(path, auth)).slice(0, 3);
  return (
    <>
      <PageHead title={`${greeting(now.getHours())}, ${user.displayName}`} sub={`Hospital overview for ${TODAY.format(now)}`}>
        {shortcuts.map((path, i) => <Link key={path} to={path} className={`btn${i === 0 ? ' p' : ''}`}>{findPage(path).label}</Link>)}
      </PageHead>
      {user.role.name === 'NO_ROLE' ? <NoRole /> : <Totals />}
      {doctorId && <Can module="APPOINTMENTS"><MyDay doctorId={doctorId} /></Can>}
      {(can('APPOINTMENTS') || can('PATIENT_ALERTS')) && <div className={can('APPOINTMENTS') && can('PATIENT_ALERTS') ? 'grid2' : ''}>
        <Can module="APPOINTMENTS"><TodaysAppointments doctorId={doctorId} /></Can>
        <Can module="PATIENT_ALERTS"><OpenAlerts doctorId={doctorId} /></Can>
      </div>}
      <Can module="WARDS_BEDS"><WardOccupancy /></Can>
    </>
  );
}
