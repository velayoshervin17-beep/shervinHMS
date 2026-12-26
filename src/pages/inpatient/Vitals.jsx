import { useState } from 'react';
import { Can } from '../../auth';
import { API } from '../../constant';
import { useStayRecord } from '../../queries';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Card, Empty, Icon, Loaded, Seg } from '../../ui';

const CHARTS = [['temperature', 'Temperature', '°C'], ['heartRate', 'Heart rate', 'bpm'], ['spo2', 'Oxygen saturation', '%'], ['respiratoryRate', 'Respiratory rate', '/min']];
// The limits only stop impossible readings, the same ones the backend refuses. They are not clinical thresholds.
const FIELDS = [
  ['systolic', 'Systolic pressure (mmHg)', 1, 400], ['diastolic', 'Diastolic pressure (mmHg)', 0, 300], ['heartRate', 'Heart rate (bpm)', 0, 400], ['respiratoryRate', 'Respiratory rate (/min)', 0, 150],
  ['temperature', 'Body temperature (°C)', 10, 50, 0.1], ['spo2', 'Oxygen saturation (%)', 0, 100], ['painScore', 'Pain score (0 to 10)', 0, 10], ['weightKg', 'Weight (kg)', 0.1, 999.99, 0.01],
].map(([k, label, min, max, step = 1]) => ({ k, label, type: 'number', min, max, step, req: !['painScore', 'weightKg'].includes(k) })).concat({ k: 'notes', label: 'Notes', type: 'area', full: true });

export default function VitalSigns({ a, admitted }) {
  const [view, setView] = useState('Trends'); const [add, setAdd] = useState(false); const query = useStayRecord(a.id, 'vital-signs', API.ADMISSIONS.VITAL_SIGNS);
  return (
    <>
      <div className="row"><Seg items={['Trends', 'Table']} value={view} onChange={setView} /><span className="sp" />{admitted && <Can module="VITAL_SIGNS" action="WRITE"><button className="btn p" onClick={() => setAdd(true)}><Icon n="heart" s />Record vital signs</button></Can>}</div>
      <Loaded query={query}>{rows => (!rows.length ? <Card><Empty icon="heart" title="No vital signs recorded yet" /></Card>
        : view === 'Trends' ? <><div className="grid2">{CHARTS.map(([k, label, unit]) => <Card key={k} title={label} sub={`Latest ${rows[0][k]} ${unit}, ${fullDateTime(rows[0].recordedAt)}`}><Trend rows={rows.slice(0, 30).reverse()} k={k} label={label} unit={unit} /></Card>)}</div>{rows.length > 30 && <div className="hint">The charts show the latest 30 readings. The table shows all {rows.length}.</div>}</>
          : <Card pad={false}><div className="tw"><table className="tbl"><thead><tr><th>Date & time</th><th>BP (mmHg)</th><th>HR (bpm)</th><th>RR (/min)</th><th>Temp (°C)</th><th>SpO₂ (%)</th><th>Pain (/10)</th><th>Weight (kg)</th><th>Recorded by</th><th>Notes</th></tr></thead><tbody>
            {rows.map(x => <tr key={x.id}><td>{fullDateTime(x.recordedAt)}</td><td>{x.bloodPressure}</td><td>{x.heartRate}</td><td>{x.respiratoryRate}</td><td>{x.temperature}</td><td>{x.spo2}</td><td>{x.painScore ?? '—'}</td><td>{x.weightKg ?? '—'}</td><td>{x.recordedBy}</td><td className="wrap-t">{x.notes || '—'}</td></tr>)}
          </tbody></table></div></Card>)}</Loaded>
      <div className="hint">Readings are shown as recorded. The system does not mark them as normal or abnormal, because clinical staff have not set any limits.</div>
      {add && <FormModal title="Record vital signs" sub={a.patient.fullName} fields={FIELDS} saveLabel="Save readings" done="Vital signs recorded" check={v => v.systolic && v.diastolic && Number(v.diastolic) >= Number(v.systolic) && { diastolic: 'Must be lower than the systolic pressure' }}
        note={() => <div className="hint">Saved under your name with the current time.</div>} toRequest={body => ({ path: API.ADMISSIONS.VITAL_SIGNS(a.id), body })} onClose={() => setAdd(false)} />}
    </>
  );
}

// One line over time. Point at a reading to see its value; the table view holds the same numbers.
function Trend({ rows, k, label, unit }) {
  const W = 520, H = 170, left = 40, right = 12, top = 12, bottom = 28; const [at, setAt] = useState(null);
  const values = rows.map(r => r[k]); const spread = Math.max(...values) - Math.min(...values); const pad = spread * 0.2 || 1;
  const min = Math.min(...values) - pad, max = Math.max(...values) + pad;
  const x = i => (rows.length === 1 ? (left + W - right) / 2 : left + (i / (rows.length - 1)) * (W - left - right)); const y = v => top + (1 - (v - min) / (max - min)) * (H - top - bottom);
  const ticks = [0.1, 0.5, 0.9].map(p => min + (max - min) * p); const half = Math.min(14, (W - left - right) / rows.length / 2);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${rows.length} readings, latest ${values.at(-1)} ${unit}`} onMouseLeave={() => setAt(null)}>
      {ticks.map(t => <g key={t}><line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke="#E2E8F0" /><text x={left - 6} y={y(t) + 4} fontSize="11" textAnchor="end" fill="#64748B">{t.toFixed(max - min < 5 ? 1 : 0)}</text></g>)}
      <polyline fill="none" stroke="#172B4D" strokeWidth="2" points={rows.map((r, i) => `${x(i)},${y(r[k])}`).join(' ')} />
      {rows.map((r, i) => <g key={r.id} onMouseEnter={() => setAt(i)}><rect x={x(i) - half} y={top} width={half * 2} height={H - top - bottom} fill="transparent" /><circle cx={x(i)} cy={y(r[k])} r={at === i ? 5 : 4} fill="#172B4D" stroke="#fff" strokeWidth="2" /></g>)}
      {rows.length > 1 && [0, rows.length - 1].map(i => <text key={i} x={x(i)} y={H - 8} fontSize="11" textAnchor={i ? 'end' : 'start'} fill="#64748B">{fullDateTime(rows[i].recordedAt)}</text>)}
      {at != null && <g pointerEvents="none" transform={`translate(${Math.min(x(at) + 8, W - 170)},${top})`}><rect width="162" height="38" rx="6" fill="#fff" stroke="#E2E8F0" /><text x="8" y="16" fontSize="11" fill="#64748B">{fullDateTime(rows[at].recordedAt)}</text><text x="8" y="31" fontSize="12" fontWeight="600" fill="#172B4D">{rows[at][k]} {unit}</text></g>}
    </svg>
  );
}
