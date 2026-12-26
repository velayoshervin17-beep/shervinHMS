import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { ageSex, bedLabel, dayOfStay, FLAG_TONE, readable } from '../format';
import { useAdmission, useRecord, useStayRecord, usePatientPhoto } from '../queries';
import { fullDateTime } from '../time';
import ClinicalRecords from '../components/ClinicalRecords';
import ReportConcern from '../components/ReportConcern';
import { Avatar, Badge, Empty, Icon, NotFoundOr, Tabs } from '../ui';
import NursingCare from './inpatient/Care';
import Discharge from './inpatient/Discharge';
import Medications from './inpatient/Meds';
import TreatmentPlan from './inpatient/Plan';
import { Accommodation, MedicalHistory, Overview, StayAlerts } from './inpatient/Stay';
import VitalSigns from './inpatient/Vitals';

const StayRecords = ({ a }) => <ClinicalRecords patientId={a.patientId} admission={a} />;

// Each tab, its screen and the modules that open it. Any one of them is enough.
const TABS = [
  ['Overview', Overview, []], ['Clinical records', StayRecords, ['MEDICAL_RECORDS']], ['Treatment plan', TreatmentPlan, ['TREATMENT_PLANS']], ['Medications', Medications, ['MEDICATION_ORDERS', 'MEDICATION_ADMINISTRATION']],
  ['Nursing care', NursingCare, ['NURSING_TASKS']], ['Vital signs', VitalSigns, ['VITAL_SIGNS']], ['Alerts', StayAlerts, ['PATIENT_ALERTS']],
  ['Accommodation', Accommodation, ['ADMISSIONS']], ['Medical history', MedicalHistory, ['MEDICAL_RECORDS']], ['Discharge', Discharge, ['DISCHARGES']],
];

export default function InpatientProfile() {
  const { id } = useParams();
  return /^\d+$/.test(id) ? <Profile key={id} id={id} /> : <Empty title="Admission not found" />;
}

function Profile({ id }) {
  const { can } = useAuth(); const [sp, setSp] = useSearchParams(); const [report, setReport] = useState(false);
  const { data: a, error, refetch } = useAdmission(id);
  const photo = usePatientPhoto(a?.patientId, Boolean(a) && can('PATIENTS'));
  const flags = useRecord(['patient', String(a?.patientId), 'active-flags'], API.PATIENTS.FLAGS(a?.patientId), Boolean(a) && can('MEDICAL_RECORDS'));
  const alerts = useStayRecord(id, 'patient-alerts', API.ADMISSIONS.PATIENT_ALERTS, can('PATIENT_ALERTS')).data?.filter(x => x.status !== 'RESOLVED').length;
  if (!a) return error ? <NotFoundOr error={error} retry={refetch} title="Admission not found" /> : <div className="loading">Loading admission…</div>;
  const tabs = TABS.filter(([, , modules]) => !modules.length || modules.some(m => can(m))); const [name, Tab] = tabs.find(([t]) => t === sp.get('tab')) || tabs[0];
  const go = t => setSp({ tab: t }, { replace: true }); // replace: Back leaves the profile, not just the tab
  const admitted = a.status === 'ADMITTED'; const p = a.patient;
  return (
    <>
      <div className="card"><div className="cp col" style={{ gap: 16 }}>
        <div className="row" style={{ alignItems: 'flex-start' }}><Avatar name={p.fullName} src={photo} tone="lg b" />
          <div className="col" style={{ gap: 2 }}><div className="row"><h1 className="h1">{p.fullName}</h1><Badge s={readable(a.status)} />{alerts > 0 && <span className="bd noshow">{alerts} open alert{alerts > 1 && 's'}</span>}</div><div className="sub">{p.patientNo} · {a.admissionNo} · {ageSex(p)}</div></div>
          <span className="sp" />{admitted && <Can module="PATIENT_ALERTS" action="WRITE"><button className="btn o" onClick={() => setReport(true)}><Icon n="alert" s />Report patient concern</button></Can>}
          <Can module="PATIENTS"><Link className="btn" to={`/patients/${p.id}`}>Patient record</Link></Can></div>
        <dl className="pbar">{[['Admitted', fullDateTime(a.admittedAt)], admitted ? ['Length of stay', `Day ${dayOfStay(a.admittedAt)}`] : ['Discharged', fullDateTime(a.dischargedAt)], [admitted ? 'Bed' : 'Last bed', bedLabel(a.location)], ['Attending physician', a.attendingDoctor]].map(([k, v]) => <div key={k} className="pmeta"><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {flags.error && <div className="al bad" role="alert">Allergies and flags did not load. Check the patient record before giving treatment.</div>}
        {flags.data?.length > 0 && <div className="flags">{flags.data.map(f => <span key={f.id} className={`flagc ${FLAG_TONE[f.type]}`}>{f.label}</span>)}</div>}
      </div><Tabs tabs={tabs.map(([t]) => t)} value={name} onChange={go} /></div>
      {!admitted && <div className="al info">This admission is closed. Its records can be read but not changed.</div>}
      <Tab a={a} admitted={admitted} go={go} />
      {report && <ReportConcern admission={a} onClose={() => setReport(false)} />}
    </>
  );
}
