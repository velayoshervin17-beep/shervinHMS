import { useState } from 'react';
import { API } from '../../constant';
import { useRecord } from '../../queries';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Card, Empty, Icon, Loaded } from '../../ui';

// The limits only stop impossible readings, the same ones the backend refuses. They are not clinical thresholds.
const FIELDS = [
  ['systolic', 'Systolic pressure (mmHg)', 1, 400], ['diastolic', 'Diastolic pressure (mmHg)', 0, 300], ['heartRate', 'Heart rate (bpm)', 0, 400], ['respiratoryRate', 'Respiratory rate (/min)', 0, 150],
  ['temperature', 'Body temperature (°C)', 10, 50, 0.1], ['spo2', 'Oxygen saturation (%)', 0, 100], ['painScore', 'Pain score (0 to 10)', 0, 10], ['weightKg', 'Weight (kg)', 0.1, 999.99, 0.01],
].map(([k, label, min, max, step = 1]) => ({ k, label, type: 'number', min, max, step, req: !['painScore', 'weightKg'].includes(k) })).concat({ k: 'notes', label: 'Notes', type: 'area', full: true });

export default function Vitals({ visit, open, canWrite }) {
  const [add, setAdd] = useState(false);
  const query = useRecord(['outpatient-visit', String(visit.id), 'vital-signs'], API.OUTPATIENT_VISITS.VITAL_SIGNS(visit.id));
  return (
    <>
      <Card title="Vital signs" sub="Readings taken during this OPD visit, newest first." pad={false}
        actions={open && canWrite && <button className="btn p sm" onClick={() => setAdd(true)}><Icon n="heart" s />Record vital signs</button>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date & time</th><th>BP (mmHg)</th><th>HR (bpm)</th><th>RR (/min)</th><th>Temp (°C)</th><th>SpO₂ (%)</th><th>Pain (/10)</th><th>Weight (kg)</th><th>Recorded by</th><th>Notes</th></tr></thead><tbody>
          {rows.map(x => <tr key={x.id}><td>{fullDateTime(x.recordedAt)}</td><td>{x.bloodPressure}</td><td>{x.heartRate}</td><td>{x.respiratoryRate}</td><td>{x.temperature}</td><td>{x.spo2}</td><td>{x.painScore ?? '—'}</td><td>{x.weightKg ?? '—'}</td><td>{x.recordedBy}</td><td className="wrap-t">{x.notes || '—'}</td></tr>)}
        </tbody></table></div> : <Empty icon="heart" title="No vital signs recorded yet" />)}</Loaded>
      </Card>
      <div className="hint">Readings are shown as recorded. The system does not mark them as normal or abnormal, because clinical staff have not set any limits.</div>
      {add && <FormModal title="Record vital signs" sub={visit.visitNo} fields={FIELDS} saveLabel="Save readings" done="Vital signs recorded" onClose={() => setAdd(false)}
        check={v => v.systolic && v.diastolic && Number(v.diastolic) >= Number(v.systolic) && { diastolic: 'Must be lower than the systolic pressure' }}
        note={() => <div className="hint">Saved under your name with the current time.</div>}
        toRequest={body => ({ path: API.OUTPATIENT_VISITS.VITAL_SIGNS(visit.id), body })} />}
    </>
  );
}
