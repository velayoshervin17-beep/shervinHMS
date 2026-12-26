import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { age, cancellation, clock, fullDate, readable, rescheduling } from '../format';
import { useAppointments, useRecord } from '../queries';
import { fullDateTime } from '../time';
import { AppointmentAction, StatusCell, actionsFor, appointmentPath, who } from '../components/AppointmentActions';
import { OpdVisitButton } from '../components/OpdActions';
import PatientMatches from '../components/PatientMatches';
import SameDay from '../components/SameDay';
import { Badge, Card, Details, Empty, Icon, Loaded, NotFoundOr, PageHead } from '../ui';

const EVENTS = { BOOKED: ['Booked', 'cal'], EDITED: ['Details edited', 'doc'], LINKED: ['Linked to a patient record', 'user'], RESCHEDULED: ['Rescheduled', 'swap'], CONFIRMED: ['Confirmed', 'check'], CHECKED_IN: ['Checked in', 'user'], COMPLETED: ['Completed', 'check'], NO_SHOW: ['Marked as no show', 'x'], CANCELLED: ['Cancelled', 'x'] };
const visitTime = (date, time) => `${fullDate(date)}, ${clock(time)}`;
const birth = date => date && `${fullDate(date)} (${age(date)} years)`;

// Both lists have the latest first, so the first move belongs to the first "Rescheduled" step, and so on.
function withMoves(history, moves) {
  let next = 0;
  return history.map(h => (h.event === 'RESCHEDULED' ? { ...h, move: moves[next++] } : h));
}

function History({ a, history }) {
  const moves = useRecord(['appointments', a.id, 'reschedules'], API.APPOINTMENTS.RESCHEDULES(a.id));
  return (
    <Card title="Appointment history">
      <Loaded query={history}>{list => (list.length ? <div className="hist">{withMoves(list, moves.data || []).map((h, i) => { const [label, icon] = EVENTS[h.event] || [readable(h.event), 'info']; const m = h.move;
        return <div key={i} className="hi"><span className="hd2"><Icon n={icon} s /></span><div><b>{label}{h.event === 'BOOKED' && !h.by ? ' online by the guest' : h.by ? ` by ${h.by}` : ''}</b><div className="sub sm">{fullDateTime(h.at)}</div>
          {m && <div><s className="sub">{visitTime(m.previousDate, m.previousTime)}{m.previousDoctor !== m.newDoctor && ` · ${m.previousDoctor}`}</s><br />Moved to <b>{visitTime(m.newDate, m.newTime)}</b>{m.previousDoctor !== m.newDoctor && ` · ${m.newDoctor}`}<br />{rescheduling(m)}</div>}
          {h.event === 'CANCELLED' && cancellation(a) && <div>{cancellation(a)}</div>}</div></div>; })}</div> : <p className="sub">No history was recorded for this appointment.</p>)}</Loaded>
    </Card>
  );
}

function OtherVisits({ a }) {
  const query = useAppointments({ patientId: a.patientId, size: 11 });
  return (
    <Card title="Other appointments of this patient" pad={false}>
      <Loaded query={query}>{data => { const others = data.items.filter(x => x.id !== a.id).slice(0, 10);
        return others.length ? <div className="tw"><table className="tbl"><thead><tr><th>Appointment</th><th>Date and time</th><th>Doctor</th><th>Reason</th><th>Status</th></tr></thead><tbody>
          {others.map(x => <tr key={x.id}><td className="ref"><Link to={appointmentPath(x)}>{x.appointmentNo}</Link></td><td>{visitTime(x.date, x.time)}</td><td>{x.doctor}</td><td className="wrap-t">{x.reason || '—'}</td><td><StatusCell a={x} /></td></tr>)}
        </tbody></table></div> : <Empty icon="cal" title="No other appointments" />; }}</Loaded>
    </Card>
  );
}

function Appointment({ a }) {
  const auth = useAuth(); const { can } = auth; const [ask, setAsk] = useState(null); const actions = actionsFor(a, auth); const waiting = ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status);
  const history = useRecord(['appointments', a.id, 'history'], API.APPOINTMENTS.HISTORY(a.id)); const arrived = history.data?.find(h => h.event === 'CHECKED_IN');
  const showMatches = Boolean(a.guestName && !a.patientId && can('PATIENTS'));
  const matches = useRecord(['appointments', a.id, 'patient-matches'], API.APPOINTMENTS.PATIENT_MATCHES(a.id), showMatches);
  const matchCount = matches.data?.length || 0; const matchRef = useRef(null);
  const isNext = what => ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(what);
  return (
    <>
      <PageHead title={<span className="row">{a.appointmentNo}<Badge s={readable(a.status)} />{a.guestName && <span className={`bd ${a.patientId ? 'linked' : 'guest'}`}>{a.patientId ? 'Guest booking, linked to a patient' : matches.data ? (matchCount ? `${matchCount} possible record${matchCount === 1 ? '' : 's'}` : 'No matching record') : 'Guest, not yet registered'}</span>}</span>} sub={`${who(a)} · ${visitTime(a.date, a.time)} · ${a.doctor}`}>
        {[...actions].reverse().map(([label, what, danger], i, all) => <button key={what} className={`btn${danger ? ' d' : i === all.length - 1 && isNext(what) ? ' p' : ''}`} onClick={() => setAsk(what)}>{label}</button>)}
        <OpdVisitButton appointment={a} />
      </PageHead>
      {showMatches && matchCount > 0 && <div className="al warn"><Icon n="info" /><div><b>{matchCount} possible existing patient{matchCount === 1 ? '' : 's'} found</b><div>Compare the guest's details and ID card with the patient record before check-in or creating a new one. <button type="button" className="lnk under" onClick={() => matchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Review matches</button></div></div></div>}
      {a.status === 'CHECKED_IN' && <div className="al ok"><Icon n="check" /><div><b>{who(a)} is checked in</b>{arrived && <div>{fullDateTime(arrived.at)}{arrived.by && ` by ${arrived.by}`}</div>}</div></div>}
      {a.status === 'CHECKED_IN' && showMatches && matches.data && !matchCount && <div className="al warn"><Icon n="info" /><div>This guest has no patient record yet and no existing record matches their details. Check the details below before you create a new one.</div></div>}
      {a.status === 'CANCELLED' && <div className="al bad"><Icon n="x" /><div><b>This appointment was cancelled</b><div>{cancellation(a) || 'The reason was not recorded.'}</div></div></div>}
      {a.doctorAway && <div className="al warn"><Icon n="alert" /><div><b>{a.doctor} is on leave that day</b><div>Call the patient and reschedule to another day, or to another doctor of the department.</div></div></div>}
      {waiting && can('APPOINTMENTS', 'WRITE') && <SameDay date={a.date} appointmentId={a.id} />}
      <div className="split"><div className="stack">
        {showMatches && <div ref={matchRef}><Card title="Possible existing patients" sub="Compare the guest's details and ID card with the patient record before linking."><PatientMatches appointment={a} query={matches} /></Card></div>}
        <Card title="Appointment"><Details of={[['Doctor', a.doctor], ['Department', a.department], ['Date', fullDate(a.date)], ['Time', clock(a.time)], ['Visit type', readable(a.type)], ['Booked through', readable(a.source)], ['Reason for visit', a.reason], ['Additional notes', a.additionalNotes]]} /></Card>
        <Card title={a.patientId ? 'Patient' : 'Guest'} actions={a.patientId && can('PATIENTS') && <Link className="btn sm" to={`/patients/${a.patientId}`}>Open patient record</Link>}>
          {a.patientId && <Details of={[['Name', a.patientName], ['Patient ID', a.patientNo], ['Phone', a.patientPhone]]} />}
          {a.patientId && a.guestName && <h3 className="h3 gap">Details given when booking</h3>}
          {a.guestName && <Details of={[['Name', [a.guestFirstName, a.guestMiddleName, a.guestLastName].filter(Boolean).join(' ')], ['Date of birth', birth(a.guestBirthDate)], ['Sex', a.guestSex && readable(a.guestSex)], ['Phone', a.guestPhone], ['Email', a.guestEmail], ['Blood type', a.guestBloodType], ['Address', a.guestAddress], ['Visited before', a.guestVisitedBefore && readable(a.guestVisitedBefore)], ['Patient ID given', a.guestPatientIdProvided]]} />}</Card>
        {a.patientId && <OtherVisits a={a} />}
      </div><History a={a} history={history} /></div>
      {ask && <AppointmentAction appointment={a} ask={ask} onClose={() => setAsk(null)} />}
    </>
  );
}

export default function AppointmentDetails() {
  const { id } = useParams(); const { data, error, refetch } = useRecord(['appointments', id], API.APPOINTMENTS.DETAIL(id));
  if (data) return <Appointment key={id} a={data} />;
  return error ? <NotFoundOr error={error} retry={refetch} title="Appointment not found" /> : <div className="loading">Loading appointment…</div>;
}
