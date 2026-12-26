import { useState } from 'react';
import { Link } from 'react-router-dom';
import { API } from '../../constant';
import { DOSE_UNITS, MEDICATION_ROUTES } from '../../options';
import { useRecord } from '../../queries';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Card, Empty, Icon, Loaded } from '../../ui';

const FIELDS = [
  { k: 'medicationName', label: 'Medication name', req: true, full: true, maxLength: 150 },
  { k: 'dose', label: 'Dose', req: true, maxLength: 60 },
  { k: 'unit', label: 'Dose unit', options: DOSE_UNITS },
  { k: 'route', label: 'Route', options: MEDICATION_ROUTES },
  { k: 'frequency', label: 'Frequency', req: true, maxLength: 100, hint: 'e.g. Every 6 hours' },
  { k: 'duration', label: 'Duration', maxLength: 100, hint: 'e.g. 3 days' },
  { k: 'instructions', label: 'Instructions', type: 'area', full: true },
];
const opdPath = id => `/outpatient/${id}`;

// Prescriptions written during this visit, plus the patient's earlier OPD prescriptions for look-back.
export default function Prescriptions({ visit, history, open, canWrite }) {
  const [add, setAdd] = useState(false);
  const query = useRecord(['outpatient-visit', String(visit.id), 'prescriptions'], API.OUTPATIENT_VISITS.PRESCRIPTIONS(visit.id));
  return (
    <div className="stack">
      <Card title="Prescriptions" sub="Prescriptions are signed and kept so doctors can look back at them." pad={false}
        actions={open && canWrite && <button className="btn p sm" onClick={() => setAdd(true)}><Icon n="pill" s />Add prescription</button>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Medication</th><th>Dose</th><th>Route</th><th>Frequency</th><th>Duration</th><th>Instructions</th><th>Prescribed by</th></tr></thead><tbody>
          {rows.map(p => <tr key={p.id}><td>{fullDateTime(p.prescribedAt)}</td><td><b>{p.medicationName}</b></td><td>{[p.dose, p.unit].filter(Boolean).join(' ')}</td><td>{p.route || '—'}</td><td>{p.frequency}</td><td>{p.duration || '—'}</td><td className="wrap-t">{p.instructions || '—'}</td><td>{p.prescribingDoctor}</td></tr>)}
        </tbody></table></div> : <Empty icon="pill" title="No prescriptions yet" body="The doctor can add a prescription while the visit is open." />)}</Loaded>
      </Card>
      <Card title="Earlier OPD prescriptions" sub="What this patient was prescribed at previous outpatient visits." pad={false}>
        <Loaded query={history}>{data => { const earlier = data.prescriptions.filter(p => p.visitId !== visit.id); return (earlier.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Visit</th><th>Medication</th><th>Dose</th><th>Route</th><th>Frequency</th><th>Duration</th><th>Prescribed by</th></tr></thead><tbody>
          {earlier.map(p => <tr key={p.id}><td>{fullDateTime(p.prescribedAt)}</td><td className="ref"><Link to={opdPath(p.visitId)}>{p.visitNo}</Link></td><td><b>{p.medicationName}</b></td><td>{[p.dose, p.unit].filter(Boolean).join(' ')}</td><td>{p.route || '—'}</td><td>{p.frequency}</td><td>{p.duration || '—'}</td><td>{p.prescribingDoctor}</td></tr>)}
        </tbody></table></div> : <Empty icon="pill" title="No earlier prescriptions" body="This is the patient’s first OPD prescription, or none were recorded before." />); }}</Loaded>
      </Card>
      {add && <FormModal title="Add prescription" sub={visit.visitNo} fields={FIELDS} saveLabel="Save prescription" done="Prescription saved" onClose={() => setAdd(false)}
        note={() => <div className="hint">Saved under your name. The system does not check doses or interactions.</div>}
        toRequest={body => ({ path: API.OUTPATIENT_VISITS.PRESCRIPTIONS(visit.id), body })} />}
    </div>
  );
}
