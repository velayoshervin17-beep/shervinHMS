import { Link, useSearchParams } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { addDays, clock, dayName, fullDate, readable, todayInput, weekStart } from '../format';
import { useAllAppointments, useAppointmentCounts, useDoctors, useRecord, withQuery } from '../queries';
import { GuestTag, StatusCell, appointmentPath, who } from '../components/AppointmentActions';
import { Card, Empty, Icon, Loaded, PageHead, Seg } from '../ui';

const VIEWS = { Day: 'day', Week: 'week', Month: 'month' }; const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LEGEND = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED'];
const tone = status => status.toLowerCase().replace('_', '');
const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' });
const hourOf = a => Number(a.time.slice(0, 2)); const hourName = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

// One day in order of time. With one doctor chosen it also shows the times that are still free.
function DayView({ date, scope }) {
  const query = useAllAppointments({ from: date, to: date, ...scope }); const one = Boolean(scope.doctorId);
  const free = useRecord(['slots', scope.doctorId, date], withQuery(API.DOCTORS.SLOTS(scope.doctorId), { date }), one && date >= todayInput());
  return (
    <Loaded query={query}>{items => { const open = one && date >= todayInput() ? free.data || [] : []; const times = [...new Set([...items, ...open].map(x => x.time))].sort();
      return times.length ? <div className="cp"><div className="tl">{times.map(time => <DayTime key={time} time={time} items={items.filter(a => a.time === time)} one={one} />)}</div></div>
        : <Empty icon="cal" title="No appointments on this day" body={one ? 'The doctor has no clinic on this day.' : 'Choose another day, doctor or department.'} />; }}</Loaded>
  );
}
const DayTime = ({ time, items, one }) => <><div className="tm">{clock(time)}</div><div className="ev">
  {items.map(a => <Link key={a.id} to={appointmentPath(a)} className="ap"><div className="apb"><b>{who(a)}</b> <GuestTag a={a} /><div className="sub sm">{[a.patientNo, a.reason, !one && a.doctor].filter(Boolean).join(' · ') || readable(a.type)}</div></div><div><StatusCell a={a} /></div></Link>)}
  {!items.some(a => a.status !== 'CANCELLED') && one && <div className="free">Free</div>}</div></>;

function WeekView({ date, scope, one }) {
  const from = weekStart(date); const days = DAYS.map((_, i) => addDays(from, i)); const today = todayInput();
  return (
    <Loaded query={useAllAppointments({ from, to: days[6], ...scope })}>{items => { const hours = [...new Set([8, 9, 10, 11, 12, 13, 14, 15, 16, ...items.map(hourOf)])].sort((x, y) => x - y);
      return <div className="tw"><table className="wkt"><thead><tr><th><span className="sr">Time</span></th>{days.map((d, i) => <th key={d} className={d === today ? 'td' : ''}><Link to={`?view=day&date=${d}${one ? `&doctor=${one}` : ''}${scope.department ? `&department=${encodeURIComponent(scope.department)}` : ''}`}>{DAYS[i]} <small>{fullDate(d).replace(/, \d+$/, '')}{d === today && ' · Today'}</small></Link></th>)}</tr></thead><tbody>
        {hours.map(h => <tr key={h}><th scope="row">{hourName(h)}</th>{days.map(d => <td key={d}>{items.filter(a => a.date === d && hourOf(a) === h).map(a =>
          <Link key={a.id} to={appointmentPath(a)} className={`cev ${tone(a.status)}`} title={`${readable(a.status)}: ${who(a)}, ${clock(a.time)}, ${a.doctor}`}><b>{clock(a.time)} {who(a)}</b>{one ? readable(a.status) : a.doctor}<span className="sr"> {readable(a.status)}</span></Link>)}</td>)}</tr>)}
      </tbody></table></div>; }}</Loaded>
  );
}

function MonthView({ date, scope, go }) {
  const first = `${date.slice(0, 7)}-01`; const last = addDays(`${addDays(first, 31).slice(0, 7)}-01`, -1); const start = weekStart(first); const today = todayInput();
  const days = []; for (let d = start; d <= last || days.length % 7; d = addDays(d, 1)) days.push(d);
  return (
    <Loaded query={useAppointmentCounts({ from: first, to: last, ...scope })}>{counts => <div className="cp col"><div className="mon">{DAYS.map(d => <div key={d} className="dw">{d}</div>)}
      {days.map(d => { if (d.slice(0, 7) !== date.slice(0, 7)) return <span key={d} />; const n = counts.filter(c => c.date === d && c.status !== 'CANCELLED').reduce((sum, c) => sum + c.count, 0);
        return <button key={d} type="button" className={`${n ? 'has' : ''}${d === today ? ' today' : ''}`} aria-label={`${fullDate(d)}, ${n} ${n === 1 ? 'appointment' : 'appointments'}`} onClick={() => go({ view: 'day', date: d })}><b>{Number(d.slice(8))}</b><span>{n ? `${n} ${n === 1 ? 'visit' : 'visits'}` : ''}</span></button>; })}</div>
      <p className="sub sm">Cancelled appointments are not counted. Choose a day to see its schedule.</p></div>}</Loaded>
  );
}

// ?view=, date=, doctor= and department= keep the view, so Back returns to it. A doctor starts with their own appointments.
export default function AppointmentCalendar() {
  const { user } = useAuth(); const [sp, setSp] = useSearchParams(); const doctors = useDoctors(); const mine = user.doctorProfileId;
  const view = Object.values(VIEWS).includes(sp.get('view')) ? sp.get('view') : mine ? 'day' : 'week'; const date = /^\d{4}-\d\d-\d\d$/.test(sp.get('date') || '') ? sp.get('date') : todayInput();
  const doctor = sp.get('doctor') ?? String(mine || ''); const department = sp.get('department') || ''; const scope = { doctorId: doctor, department };
  const go = change => setSp({ view, date, doctor, department, ...change }, { replace: true });
  const step = n => go({ date: view === 'month' ? addDays(`${date.slice(0, 7)}-15`, n * 30).slice(0, 8) + '01' : addDays(date, view === 'week' ? n * 7 : n) });
  const monday = weekStart(date); const [y, m] = date.split('-').map(Number); const own = mine && doctor === String(mine);
  const period = view === 'day' ? `${dayName(date)}, ${fullDate(date)}` : view === 'week' ? `${fullDate(monday)} to ${fullDate(addDays(monday, 6))}` : MONTH.format(new Date(y, m - 1, 1));
  const departments = [...new Set((doctors.data || []).map(d => d.department).filter(Boolean))].sort(); const listed = (doctors.data || []).filter(d => !department || d.department === department);
  return (
    <>
      <PageHead title={own ? 'My calendar' : 'Appointment calendar'} sub={period}><Link className="btn" to={`/appointments?from=${date}&to=${date}`}>List view</Link><Can module="APPOINTMENTS" action="WRITE"><Link className="btn p" to="/appointments/book"><Icon n="plus" s />Book appointment</Link></Can></PageHead>
      <Card pad={false}>
        <div className="flt"><div className="row"><button className="btn sm" onClick={() => step(-1)}>Previous</button><button className="btn sm" onClick={() => go({ date: todayInput() })}>Today</button><button className="btn sm" onClick={() => step(1)}>Next</button></div>
          <input type="date" className="in" aria-label="Date" value={date} onChange={e => e.target.value && go({ date: e.target.value })} />
          <select className="in" aria-label="Department" value={department} onChange={e => go({ department: e.target.value, doctor: '' })}><option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select>
          <select className="in" aria-label="Doctor" value={doctor} onChange={e => go({ doctor: e.target.value })}><option value="">All doctors</option>{listed.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <Seg items={Object.keys(VIEWS)} value={Object.keys(VIEWS).find(k => VIEWS[k] === view)} onChange={k => go({ view: VIEWS[k] })} /></div>
        {view !== 'month' && <div className="legend lgd">{LEGEND.map(s => <span key={s}><i className={`bd ${tone(s)}`} />{readable(s)}</span>)}</div>}
        {view === 'day' ? <DayView date={date} scope={scope} /> : view === 'week' ? <WeekView date={date} scope={scope} one={doctor} /> : <MonthView date={date} scope={scope} go={go} />}
      </Card>
    </>
  );
}
