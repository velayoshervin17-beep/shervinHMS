import { useState } from 'react';
import { useAuth } from '../auth';
import { API } from '../constant';
import { ageSex, bedLabel } from '../format';
import { ADMISSION_TYPES, LEVELS_OF_CARE, REQUEST_PRIORITY } from '../options';
import { useChange, useDepartments, useDoctors, useWardOptions } from '../queries';
import { useStore } from '../store';
import { Card, Field, Icon, Modal, PageHead } from '../ui';
import AssignBed from './AssignBed';
import PatientPicker from './PatientPicker';

// Request admission and Admit patient. Each is a page of its own, and a dialog on the patient record.
function Frame({ dialog, title, sub, role, saveLabel, busy, onSave, onClose, children }) {
  const buttons = <><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn p" disabled={busy} onClick={onSave}>{saveLabel}</button></>;
  return dialog ? <Modal title={title} sub={sub} size="lg" onClose={onClose} footer={buttons}><div className="col" style={{ gap: 20 }}>{children}</div></Modal>
    : <><PageHead title={title} sub={sub} role={role} />{children}<div className="navb">{buttons}</div></>;
}
const Section = ({ dialog, title, children }) => (dialog ? <section className="col">{title && <h2 className="h2">{title}</h2>}{children}</section> : <Card title={title}>{children}</Card>);
const Chosen = ({ p }) => <div className="in ro">{p.fullName} · {p.patientNo} · {ageSex(p)}</div>;

// patient: set when the form is opened for one patient, who then cannot be changed.
export function RequestAdmissionForm({ patient: given = null, dialog, onClose, onSaved }) {
  const { user } = useAuth(); const { toast } = useStore();
  const doctors = useDoctors(); const departments = useDepartments(); const wards = useWardOptions(); const own = doctors.data?.find(d => d.id === user.doctorProfileId);
  const [v, setV] = useState({ patient: given, requestingDoctorId: '', departmentId: '', reason: '', provisionalDiagnosis: '', requestedWardId: '', levelOfCare: 'GENERAL', priority: 'NORMAL', instructions: '' });
  const [err, setErr] = useState({}); const set = k => e => setV({ ...v, [k]: e.target.value }); const departmentId = v.departmentId || own?.departmentId || '';
  const save = useChange({ onSuccess: r => { toast('Admission request sent', 'Admission staff can see it now.'); onSaved(r); }, onError: e => setErr({ form: e.message }) });
  const submit = () => {
    const e = {}; if (!v.patient) e.patient = 'Choose the patient'; if (!user.doctorProfileId && !v.requestingDoctorId) e.doctor = 'Choose the physician'; if (!departmentId) e.department = 'Choose a department';
    if (!v.reason.trim()) e.reason = 'Enter the reason for admission'; if (!v.provisionalDiagnosis.trim()) e.diagnosis = 'Enter the provisional diagnosis';
    setErr(e); if (Object.keys(e).length) return;
    const { patient, ...rest } = v;
    save.mutate({ path: API.ADMISSION_REQUESTS.LIST, body: { ...rest, departmentId, patientId: patient.id, requestingDoctorId: user.doctorProfileId || v.requestingDoctorId, requestedWardId: v.requestedWardId || null } });
  };
  return (
    <Frame dialog={dialog} title="Request admission" sub="Your request goes to admission staff, who assign a bed and admit the patient. You are notified then." role="Doctor" saveLabel="Submit request" busy={save.isPending} onSave={submit} onClose={onClose}>
      {(doctors.error || departments.error) && <div className="al bad" role="alert">The physician or department list did not load. <button className="btn sm" onClick={() => { doctors.refetch(); departments.refetch(); }}>Try again</button></div>}
      <Section dialog={dialog}><div className="fg">
        <Field label="Patient" req error={err.patient} full>{given ? <Chosen p={given} /> : <PatientPicker blockAdmitted blockRequested value={v.patient} onChange={patient => setV({ ...v, patient })} />}</Field>
        {user.doctorProfileId ? <Field label="Requesting physician"><div className="in ro">{own?.name || user.displayName}</div></Field>
          : <Field label="Requesting physician" req error={err.doctor}><select className="in" value={v.requestingDoctorId} onChange={set('requestingDoctorId')}><option value="">Select…</option>{doctors.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
        <Field label="Department" req error={err.department}><select className="in" value={departmentId} onChange={set('departmentId')}><option value="">Select…</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Priority"><select className="in" value={v.priority} onChange={set('priority')}>{REQUEST_PRIORITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Reason for admission" req error={err.reason} full><textarea className="in" maxLength={4000} value={v.reason} onChange={set('reason')} /></Field>
        <Field label="Provisional diagnosis" req error={err.diagnosis} full hint="Entered by you. The system does not suggest diagnoses."><input className="in" maxLength={4000} value={v.provisionalDiagnosis} onChange={set('provisionalDiagnosis')} /></Field>
        <Field label="Requested ward"><select className="in" value={v.requestedWardId} onChange={set('requestedWardId')}><option value="">Any</option>{wards.data?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Level of care"><select className="in" value={v.levelOfCare} onChange={set('levelOfCare')}>{LEVELS_OF_CARE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Special instructions" full><textarea className="in" maxLength={4000} value={v.instructions} onChange={set('instructions')} /></Field>
      </div></Section>
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Frame>
  );
}

// req: an open request to admit from. patient: a patient admitted directly. Without either, staff choose one.
export function AdmitPatientForm({ req, patient: given = req?.patient ?? null, dialog, onClose, onSaved }) {
  const { toast } = useStore(); const doctors = useDoctors(); const departments = useDepartments();
  const [v, setV] = useState({ patient: given, attendingDoctorId: req?.requestingDoctorId || '', departmentId: req?.departmentId || '', type: '', reason: req?.reason || '', provisionalDiagnosis: req?.provisionalDiagnosis || '', instructions: req?.instructions || '', bed: req?.reservedBed || null });
  const [err, setErr] = useState({}); const [pick, setPick] = useState(false); const [checked, setChecked] = useState(false); const set = k => e => setV({ ...v, [k]: e.target.value });
  const save = useChange({ onSuccess: a => { toast('Patient admitted', `${a.patient.fullName} · ${a.admissionNo}`); onSaved(a); }, onError: e => setErr({ form: e.message }) });
  const submit = () => {
    const e = {}; if (!v.patient) e.patient = 'Choose a registered patient'; if (!v.attendingDoctorId) e.doctor = 'Choose the attending physician'; if (!v.departmentId) e.department = 'Choose a department';
    if (!v.type) e.type = 'Choose the admission type'; if (!v.reason.trim()) e.reason = 'Enter the reason for admission'; if (!v.bed) e.bed = 'Choose a bed'; if (!checked) e.checked = 'Verify the patient first';
    setErr(e); if (Object.keys(e).length) return;
    const { patient, bed, ...rest } = v;
    save.mutate({ path: API.ADMISSIONS.LIST, body: { ...rest, patientId: patient.id, admissionRequestId: req?.id, bedId: bed.bedId, wardId: bed.wardId } });
  };
  return (
    <>
    <Frame dialog={dialog} title="Admit patient" sub={req ? `From request #${req.id}` : 'Direct admission by authorized staff'} saveLabel="Admit patient" busy={save.isPending} onSave={submit} onClose={onClose}>
      {(doctors.error || departments.error) && <div className="al bad" role="alert">The physician or department list did not load. <button className="btn sm" onClick={() => { doctors.refetch(); departments.refetch(); }}>Try again</button></div>}
      <Section dialog={dialog} title="Patient">
        <Field label="Patient" req error={err.patient}>{given ? <Chosen p={given} /> : <PatientPicker blockAdmitted value={v.patient} onChange={patient => setV({ ...v, patient })} />}</Field></Section>
      <Section dialog={dialog} title="Admission information"><div className="fg">
        <Field label="Attending physician" req error={err.doctor}><select className="in" value={v.attendingDoctorId} onChange={set('attendingDoctorId')}><option value="">Select…</option>{doctors.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Department" req error={err.department}><select className="in" value={v.departmentId} onChange={set('departmentId')}><option value="">Select…</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Admission type" req error={err.type}><select className="in" value={v.type} onChange={set('type')}><option value="">Select…</option>{ADMISSION_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Reason for admission" req error={err.reason} full><textarea className="in" maxLength={4000} value={v.reason} onChange={set('reason')} /></Field>
        <Field label="Provisional diagnosis" full hint="Entered by the physician. The system does not suggest diagnoses."><input className="in" maxLength={4000} value={v.provisionalDiagnosis} onChange={set('provisionalDiagnosis')} /></Field>
        <Field label="Special instructions" full><textarea className="in" maxLength={4000} value={v.instructions} onChange={set('instructions')} /></Field>
      </div></Section>
      <Section dialog={dialog} title="Bed"><div className="row">{v.bed ? <><b>{bedLabel(v.bed)}</b><span className="sub sm">{v.bed.bedId === req?.reservedBed?.bedId ? 'assigned to this patient' : 'selected'}</span></> : <span className={err.bed ? 'em' : 'sub'}>{err.bed ? `⚠ ${err.bed}` : 'No bed chosen yet'}</span>}<span className="sp" /><button className="btn" onClick={() => setPick(true)}><Icon n="bed" s />{v.bed ? 'Change bed' : 'Choose bed'}</button></div></Section>
      <label className="radio"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />Patient identity and details verified</label>
      {err.checked && <span className="em">⚠ {err.checked}</span>}
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Frame>
      {pick && <AssignBed title="Choose a bed" patient={v.patient} request={req} onClose={() => setPick(false)} onPick={bed => { setV({ ...v, bed }); setPick(false); }} saveLabel="Use this bed" />}
    </>
  );
}
