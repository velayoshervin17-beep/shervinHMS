import { Link } from 'react-router-dom';
import { clock, fullDate, readable } from '../format';
import { useOutpatientHistory } from '../queries';
import { fullDateTime } from '../time';
import { Badge, Card, Empty, Loaded } from '../ui';

const opdPath = id => `/outpatient/${id}`;

// A patient's OPD visits, consultation notes and prescriptions across every visit, for doctors looking back.
// Pass history when the page already fetched it; otherwise pass patientId to load it here.
export default function OutpatientHistory({ patientId, visitId, history: given }) {
  const own = useOutpatientHistory(patientId, !given);
  const history = given || own;
  return (
    <Card title="Outpatient visit history" sub="Every OPD visit, consultation note and prescription of this patient, newest first." pad={false}>
      <Loaded query={history}>{data => (data.visits.length ? <div className="stack" style={{ gap: 20 }}>
        <div className="tw"><table className="tbl"><thead><tr><th>Visit</th><th>Date</th><th>Scheduled</th><th>Doctor</th><th>Status</th></tr></thead><tbody>
          {data.visits.map(v => <tr key={v.id}><td className="ref">{v.id === visitId ? <b>{v.visitNo}</b> : <Link to={opdPath(v.id)}>{v.visitNo}</Link>}</td><td>{fullDateTime(v.startedAt)}</td><td>{fullDate(v.appointmentDate)}, {clock(v.appointmentTime)}</td><td>{v.doctor}</td><td><Badge s={readable(v.status)} /></td></tr>)}
        </tbody></table></div>
        {data.consultations.length > 0 && <div><div className="h3 gap">Consultation notes</div><div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Visit</th><th>Type</th><th>Diagnosis</th><th>Plan</th><th>Note</th><th>Author</th></tr></thead><tbody>
          {data.consultations.map(c => <tr key={c.id}><td>{fullDateTime(c.recordedAt)}</td><td className="ref">{c.visitId === visitId ? c.visitNo : <Link to={opdPath(c.visitId)}>{c.visitNo}</Link>}</td><td>{readable(c.type)}</td><td className="wrap-t">{c.diagnosis}</td><td className="wrap-t">{c.plan || '—'}</td><td className="wrap-t pre">{c.note}</td><td>{c.author}</td></tr>)}
        </tbody></table></div></div>}
        {data.prescriptions.length > 0 && <div><div className="h3 gap">Prescriptions</div><div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Visit</th><th>Medication</th><th>Dose</th><th>Route</th><th>Frequency</th><th>Duration</th><th>Prescribed by</th></tr></thead><tbody>
          {data.prescriptions.map(p => <tr key={p.id}><td>{fullDateTime(p.prescribedAt)}</td><td className="ref">{p.visitId === visitId ? p.visitNo : <Link to={opdPath(p.visitId)}>{p.visitNo}</Link>}</td><td><b>{p.medicationName}</b></td><td>{[p.dose, p.unit].filter(Boolean).join(' ')}</td><td>{p.route || '—'}</td><td>{p.frequency}</td><td>{p.duration || '—'}</td><td>{p.prescribingDoctor}</td></tr>)}
        </tbody></table></div></div>}
      </div> : <Empty icon="doc" title="No OPD history yet" body="Notes and prescriptions from outpatient visits appear here." />)}</Loaded>
    </Card>
  );
}
