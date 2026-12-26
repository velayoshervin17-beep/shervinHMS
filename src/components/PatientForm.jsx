import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { request } from '../api';
import { useAuth } from '../auth';
import { API } from '../constant';
import { nameErrors } from '../names';
import { BLOOD_TYPES, SEX, withSaved } from '../options';
import { useChange } from '../queries';
import { sendIdPicture, uploadPhoto, useObjectUrl } from '../uploads';
import { Avatar, Field, Icon, Modal } from '../ui';
import IdFields, { NO_ID, idErrors, useIdTypes } from './IdFields';
import NameFields from './NameFields';
import PhotoDialog from './PhotoDialog';

export const NEW_PATIENT = { sex: 'FEMALE', status: 'ACTIVE' };

// Registers a patient, or edits one when the record has an ID.
// A new patient can get a photo and a main ID. They are sent after the patient is saved, so a failed upload never undoes the registration.
export default function PatientForm({ patient, onClose, onSaved }) {
  const [v, setV] = useState(patient); const [err, setErr] = useState({}); const set = k => e => setV({ ...v, [k]: e.target.value });
  const { can } = useAuth(); const client = useQueryClient(); const withId = !patient.id && can('PATIENT_IDS', 'WRITE'); const types = useIdTypes(withId);
  const [photo, setPhoto] = useState(null); const [pick, setPick] = useState(false); const [id, setId] = useState(NO_ID); const [step, setStep] = useState(null);
  const hasId = withId && Boolean(id.type || id.number.trim() || id.file); const photoUrl = useObjectUrl(photo);
  const addExtras = async p => {
    if (patient.id || !(photo || hasId)) { onSaved(p); return; }
    setStep({ patient: p }); const problems = [];
    if (photo) await uploadPhoto({ patientId: p.id }, photo).catch(e => problems.push(`The photo was not saved. ${e.message}`));
    if (hasId) {
      try {
        const documentId = id.file ? await sendIdPicture(p.id, id.file) : null;
        await request(API.PATIENTS.ID(p.id, 1), { method: 'PUT', body: { type: id.type, number: id.number, documentId, agreed: id.agreed } });
      } catch (e) { problems.push(`The ID was not saved. ${e.message}`); }
    }
    client.invalidateQueries();
    if (problems.length) setStep({ patient: p, problems }); else onSaved(p);
  };
  const save = useChange({ onSuccess: addExtras, onError: e => setErr({ form: e.message }) });
  const submit = ev => {
    ev.preventDefault();
    const e = nameErrors(v); if (!v.dateOfBirth) e.dateOfBirth = 'Enter the date of birth'; if (!v.phone?.trim()) e.phone = 'Enter a contact number';
    const forId = hasId ? idErrors(id, types.data) : {};
    setErr({ ...e, id: forId }); if (Object.keys(e).length || Object.keys(forId).length) return;
    save.mutate({ path: v.id ? API.PATIENTS.DETAIL(v.id) : API.PATIENTS.LIST, method: v.id ? 'PUT' : 'POST', body: v });
  };
  if (step) return (
    <Modal title="Patient registered" sub={`${step.patient.fullName} · ${step.patient.patientNo}`} onClose={step.problems ? () => onSaved(step.patient) : () => {}} footer={step.problems && <button className="btn p" onClick={() => onSaved(step.patient)}>Continue</button>}>
      {step.problems ? <><div className="al warn" role="alert"><div>{step.problems.map(x => <div key={x}>{x}</div>)}</div></div><div className="sub">The patient is registered. You can add what is missing from the patient page.</div></> : <div className="loading">Saving the photo and ID…</div>}
    </Modal>
  );
  return (<>
    <Modal title={v.id ? 'Edit patient' : 'Register patient'} sub={v.id ? v.patientNo : 'Creates the patient record. Admission is done separately.'} onClose={onClose} size="lg"
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn p" form="patient-form" disabled={save.isPending}>{v.id ? 'Save' : 'Register'}</button></>}>
      <form id="patient-form" className="fg" onSubmit={submit}>
        <NameFields value={v} onChange={setV} errors={err} />
        <Field label="Date of birth" req error={err.dateOfBirth}><input type="date" className="in" value={v.dateOfBirth || ''} onChange={set('dateOfBirth')} /></Field>
        <Field label="Sex" req><select className="in" value={v.sex} onChange={set('sex')}>{SEX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Contact number" req error={err.phone}><input className="in" maxLength={30} value={v.phone || ''} onChange={set('phone')} /></Field>
        <Field label="Blood type"><select className="in" value={v.bloodType || ''} onChange={set('bloodType')}><option value="">Not known</option>{withSaved(BLOOD_TYPES, v.bloodType).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {v.id && <Field label="Status"><select className="in" value={v.status} onChange={set('status')}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></Field>}
        <Field label="Address" full><input className="in" maxLength={255} value={v.address || ''} onChange={set('address')} /></Field>
        <Field label="Emergency contact name"><input className="in" maxLength={255} placeholder="Full name" value={v.emergencyContact || ''} onChange={set('emergencyContact')} /></Field>
        <Field label="Emergency contact number"><input type="tel" className="in" maxLength={30} value={v.emergencyContactPhone || ''} onChange={set('emergencyContactPhone')} /></Field>
      </form>
      {!patient.id && <section className="extra"><div className="row" style={{ gap: 16 }}><Avatar name={`${v.firstName || ''} ${v.lastName || ''}`.trim() || '?'} src={photoUrl} tone="lg b" />
        <div style={{ flex: '1 1 240px' }}><div className="nm">Photo <span className="opt">(optional)</span></div><div className="sub sm">JPEG, PNG or WebP, cropped to fit the 2 MB limit. Initials are shown until a photo is added.</div></div>
        {photo && <button type="button" className="btn sm" onClick={() => setPhoto(null)}>Remove</button>}<button type="button" className="btn sm" onClick={() => setPick(true)}><Icon n="camera" s />{photo ? 'Change photo' : 'Choose photo'}</button></div></section>}
      {withId && <section className="extra stack"><div><h3 className="h3">Main ID <span className="opt">(optional)</span></h3><div className="sub sm">Never hold up care for a missing ID. The patient page shows “ID incomplete” until one is added.</div></div>
        <IdFields value={id} onChange={setId} errors={err.id || {}} optional /></section>}
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Modal>
    {pick && <PhotoDialog title="Patient photo" saveLabel="Use photo" note="Patient photos are private. Only signed-in staff who can open this patient see them." onSave={file => { setPhoto(file); setPick(false); }} onClose={() => setPick(false)} />}
  </>);
}
