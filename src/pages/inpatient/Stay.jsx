import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Can, useAuth } from '../../auth';
import { API } from '../../constant';
import { bedLabel, fullDate, readable, shiftName } from '../../format';
import { useChange, useRecord, useStayRecord } from '../../queries';
import { useStore } from '../../store';
import { fullDateTime } from '../../time';
import AlertTable from '../../components/AlertTable';
import BedPicker from '../../components/BedPicker';
import { Badge, Card, Details, Empty, Icon, Loaded } from '../../ui';
import AssignNurse from '../../components/AssignNurse';

export function Overview({ a, admitted, go }) {
  const { can } = useAuth(); const [assign, setAssign] = useState(false);
  const summary = (title, tab, body) => <Card title={title} actions={<button className="btn g sm" aria-label={`Open ${tab}`} onClick={() => go(tab)}>Open</button>}>{body}</Card>;
  return (
    <>
      <div className="split">
        <div className="stack">
          <Can module="VITAL_SIGNS">{summary('Latest vital signs', 'Vital signs', <LatestVitals a={a} />)}</Can>
          <Can module="TREATMENT_PLANS">{summary('Treatment plan', 'Treatment plan', <LatestPlan a={a} />)}</Can>
          <Can module="NURSING_TASKS">{summary('Open nursing tasks', 'Nursing care', <OpenTasks a={a} />)}</Can>
        </div>
        <div className="stack">
          <Card title="Admission"><Details cols="c1" of={[['Department', a.department], ['Type', readable(a.type)], ['Reason', a.reason], ['Provisional diagnosis', a.provisionalDiagnosis], ['Special instructions', a.instructions], ['Request', !a.admissionRequestId ? 'Direct admission' : can('ADMISSION_REQUESTS') ? <Link to={`/admissions/requests/${a.admissionRequestId}`}>#{a.admissionRequestId}</Link> : `#${a.admissionRequestId}`], ...(a.dischargeReason ? [['Discharge reason', a.dischargeReason]] : [])]} /></Card>
          <Card title="Assigned nurses" actions={admitted && <Can module="NURSE_ASSIGNMENTS" action="WRITE"><button className="btn sm" onClick={() => setAssign(true)}>Assign nurse</button></Can>}>
            {admitted && <div className={`al ${a.nursesOnDuty.length ? 'info' : 'warn'}`} style={{ marginBottom: 14 }}><div>{a.nursesOnDuty.length ? <>On this shift: <b>{a.nursesOnDuty.join(', ')}</b></> : <b>No nurse on this shift</b>}</div></div>}
            {a.nurses.length ? <dl className="kv c1">{a.nurses.map(n => <div key={n.id}><dt>{n.shift ? shiftName(n.shift) : 'Every shift they work'}</dt><dd>{n.nurse}<div className="sub sm">{n.startsOn ? `From ${fullDate(n.startsOn)}` : `Since ${fullDateTime(n.assignedAt)}`}</div></dd></div>)}</dl> : <div className="sub">No nurse assigned.</div>}</Card>
        </div>
      </div>
      {assign && <AssignNurse patient={{ admissionId: a.id, patient: a.patient.fullName, location: a.location }} onClose={() => setAssign(false)} />}
    </>
  );
}

const LatestPlan = ({ a }) => <Loaded query={useStayRecord(a.id, 'treatment-plans', API.ADMISSIONS.TREATMENT_PLANS)}>{([p]) => (p ? <Details of={[['Diagnosis', p.diagnosis], ['Goals', p.goals], ['Review date', fullDate(p.reviewDate)], ['Status', <Badge key="s" s={readable(p.status)} />]]} /> : <div className="sub">No treatment plan yet.</div>)}</Loaded>;
const LatestVitals = ({ a }) => <Loaded query={useStayRecord(a.id, 'vital-signs', API.ADMISSIONS.VITAL_SIGNS)}>{([v]) => (v ? <><Details cols="c4" of={[['Blood pressure', `${v.bloodPressure} mmHg`], ['Heart rate', `${v.heartRate} bpm`], ['Respiratory rate', `${v.respiratoryRate} /min`], ['Temperature', `${v.temperature} °C`], ['Oxygen saturation', `${v.spo2}%`], ['Pain score', v.painScore != null && `${v.painScore} out of 10`]]} /><div className="sub sm" style={{ marginTop: 14 }}>Recorded by {v.recordedBy} · {fullDateTime(v.recordedAt)}</div></> : <div className="sub">No vital signs recorded yet.</div>)}</Loaded>;
const OpenTasks = ({ a }) => <Loaded query={useStayRecord(a.id, 'nursing-tasks', API.ADMISSIONS.NURSING_TASKS)}>{all => { const open = all.filter(t => t.status === 'ACTIVE' || t.times.length); return open.length
  ? <div className="col">{open.slice(0, 5).map(t => <div key={t.id} className="row"><b>{t.task}</b><span className="sub sm">{fullDateTime(t.dueAt)}</span>{t.overdue && <Badge s="Overdue" />}</div>)}{open.length > 5 && <div className="sub sm">and {open.length - 5} more</div>}</div> : <div className="sub">No open tasks.</div>; }}</Loaded>;

export function Accommodation({ a, admitted }) {
  const { toast } = useStore(); const [open, setOpen] = useState(false); const [err, setErr] = useState(''); const beds = useStayRecord(a.id, 'beds', API.ADMISSIONS.BEDS);
  const move = useChange({ onSuccess: x => { toast('Patient transferred', bedLabel(x.location)); setOpen(false); }, onError: e => setErr(e.message) });
  return (
    <>
      <Card title="Bed history" sub="Earlier beds are kept" pad={false} actions={admitted && <Can module="ADMISSIONS" action="WRITE"><button className="btn" onClick={() => { setErr(''); setOpen(true); }}><Icon n="swap" s />Transfer patient</button></Can>}>
        <Loaded query={beds}>{rows => <div className="tw"><table className="tbl"><thead><tr><th>Bed</th><th>From</th><th>Until</th><th>Reason</th><th>By</th></tr></thead><tbody>{rows.map(b => <tr key={b.id}><td className="nm">{bedLabel(b.location)}</td><td>{fullDateTime(b.startedAt)}</td><td>{b.endedAt ? fullDateTime(b.endedAt) : <Badge s="Active">Current</Badge>}</td><td className="wrap-t">{b.reason || '—'}</td><td>{b.assignedBy || '—'}</td></tr>)}</tbody></table></div>}</Loaded></Card>
      {open && <BedPicker title="Transfer patient" sub={`Now in ${bedLabel(a.location)}`} wardId={a.wardId} needReason wardNote="The assigned nurses stay with this ward. The new ward assigns its own." confirmLabel="Transfer" busy={move.isPending} error={err} onClose={() => setOpen(false)} onPick={(b, reason) => { setErr(''); move.mutate({ path: API.ADMISSIONS.TRANSFER(a.id), body: { bedId: b.bedId, reason } }); }} />}
    </>
  );
}

export function StayAlerts({ a }) {
  const query = useStayRecord(a.id, 'patient-alerts', API.ADMISSIONS.PATIENT_ALERTS);
  return <Card title="Patient alerts" pad={false}><Loaded query={query}>{rows => (rows.length ? <AlertTable alerts={rows} /> : <Empty icon="bell" title="No alerts for this patient" />)}</Loaded></Card>;
}

// Read here, changed on the patient record.
export function MedicalHistory({ a }) {
  const id = a.patientId; const history = useRecord(['patient', String(id), 'history'], API.PATIENTS.MEDICAL_HISTORY(id)); const allergies = useRecord(['patient', String(id), 'allergies'], `${API.PATIENTS.ALLERGIES(id)}?includeInactive=true`);
  const edit = <Can module="PATIENTS"><Link className="btn sm" to={`/patients/${id}`}>Patient record</Link></Can>;
  return <>
    <Card title="Allergies" pad={false} actions={edit}><Loaded query={allergies}>{all => { const rows = all.filter(x => x.active); return rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Allergen</th><th>Reaction</th><th>Severity</th></tr></thead><tbody>{rows.map(x => <tr key={x.id}><td className="nm">{x.allergen}</td><td>{x.reaction || '—'}</td><td>{readable(x.severity)}</td></tr>)}</tbody></table></div> : <Empty title="No allergies recorded" />; }}</Loaded></Card>
    <Card title="Medical history" pad={false}><Loaded query={history}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Condition</th><th>Type</th><th>Since</th><th>Notes</th><th>Recorded by</th></tr></thead><tbody>{rows.map(x => <tr key={x.id}><td className="nm">{x.condition}</td><td>{readable(x.type)}</td><td>{x.since || '—'}</td><td className="wrap-t">{x.notes || '—'}</td><td>{x.recordedBy}</td></tr>)}</tbody></table></div> : <Empty title="No medical history recorded" />)}</Loaded></Card>
  </>;
}
