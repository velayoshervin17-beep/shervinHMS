import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { request } from '../api';
import { useAuth } from '../auth';
import { API } from '../constant';
import { fullDate } from '../format';
import { useChange, useRecord } from '../queries';
import { useStore } from '../store';
import { openFile, sendIdPicture, useOpenedFile } from '../uploads';
import { Card, Confirm, Icon, Loaded, Modal, RowMenu } from '../ui';
import { FileView } from './FilePreview';
import IdFields, { ClassTag, IdDrawing, NO_ID, idErrors, useIdTypes } from './IdFields';

const SLOTS = [1, 2, 3];
const slotName = slot => (slot === 1 ? 'Main ID' : 'Optional ID');

// The IDs of a patient. Show it only to users with the Patient IDs permission.
export default function PatientIds({ patient }) {
  const { can } = useAuth(); const { toast } = useStore(); const client = useQueryClient(); const canWrite = can('PATIENT_IDS', 'WRITE');
  const query = useRecord(['patient', String(patient.id), 'ids'], API.PATIENTS.IDS(patient.id));
  const [edit, setEdit] = useState(null); const [view, setView] = useState(null); const [ask, setAsk] = useState(null);
  const remove = useChange({ onSuccess: () => toast('ID removed'), onError: e => toast('ID not removed', e.message, 'bad') });
  // Opened by the click and not by the dialog, so each click is one entry in the audit log.
  const open = id => setView({ id, opening: id.documentId && openFile(() => request(API.DOCUMENTS.LINK(id.documentId), { method: 'POST', body: { patientId: patient.id } })) });
  const cell = (slot, id) => (
    <div key={slot} className={`idc${id ? '' : ' none'}`}>
      <div className="hd"><span className="lab">{slotName(slot)}</span>{id && <RowMenu label={`Actions for ${id.label}`} items={[[id.documentId ? 'View picture' : 'View ID', () => open(id)], ...(canWrite ? [['Edit', () => setEdit({ slot, id })], ['Remove', () => setAsk(id), true]] : [])]} />}</div>
      {id ? <div className="bot"><div className="idpic">{id.documentId ? <IdDrawing /> : <span className="sub sm">No picture</span>}</div><div style={{ minWidth: 0 }}><div className="nm">{id.label}</div><div className="sub num">{id.maskedNumber}</div><div style={{ marginTop: 6 }}><ClassTag primary={id.primary} /></div></div></div>
        : <><div className="sub sm">{slot === 1 ? 'Not needed to register or admit. Add it when the patient has one.' : 'For example a senior citizen, PWD or company ID.'}</div>{canWrite && <div><button className="btn sm" onClick={() => setEdit({ slot })}><Icon n="plus" s />Add ID</button></div>}</>}
    </div>
  );
  return (
    <Card title="Patient IDs" sub="Only staff with the Patient IDs permission see this card." actions={query.data && <span className={`bd ${query.data.complete ? 'completed' : 'pending'}`}>{query.data.complete ? 'ID complete' : 'ID incomplete'}</span>}>
      <Loaded query={query}>{({ ids }) => <div className="ids">{SLOTS.map(slot => cell(slot, ids.find(id => id.slot === slot)))}</div>}</Loaded>
      {edit && <IdDialog patient={patient} {...edit} onClose={() => setEdit(null)} onSaved={() => { client.invalidateQueries(); toast('ID saved'); setEdit(null); }} />}
      {view && <ViewId patient={patient} {...view} onClose={() => setView(null)} />}
      {ask && <Confirm title={`Remove ${ask.label}?`} body="The number and its picture are no longer shown. You can add the ID again later." confirmLabel="Remove ID" danger onCancel={() => setAsk(null)} onConfirm={() => { remove.mutate({ path: API.PATIENTS.ID(patient.id, ask.slot), method: 'DELETE' }); setAsk(null); }} />}
    </Card>
  );
}

function IdDialog({ patient, slot, id, onClose, onSaved }) {
  const types = useIdTypes(true); const [v, setV] = useState(id ? { ...NO_ID, type: id.type, documentId: id.documentId } : NO_ID); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false);
  const sent = useRef({}); // A picture that was already sent is not sent again when saving failed.
  const save = async ev => {
    ev.preventDefault(); const e = idErrors(v, types.data, id); setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (v.file && sent.current.file !== v.file) sent.current = { file: v.file, documentId: await sendIdPicture(patient.id, v.file) };
      await request(API.PATIENTS.ID(patient.id, slot), { method: 'PUT', body: { type: v.type, number: v.number, documentId: v.file ? sent.current.documentId : v.documentId, agreed: v.agreed } });
      onSaved();
    } catch (x) { if (x.status === 400 || x.status === 409) sent.current = {}; setErr({ form: x.message }); setBusy(false); }
  };
  return (
    <Modal title={`${id ? 'Edit' : 'Add'} ${slotName(slot).replace(/^./, c => c.toLowerCase())}`} sub={`${patient.fullName} · ${patient.patientNo}`} onClose={busy ? () => {} : onClose}
      footer={<><button className="btn" disabled={busy} onClick={onClose}>Cancel</button><button className="btn p" form="id-form" disabled={busy || !types.data}>{busy ? 'Saving…' : 'Save ID'}</button></>}>
      <form id="id-form" className="stack" onSubmit={save}><IdFields value={v} onChange={setV} errors={err} patientId={patient.id} saved={id} /></form>
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Modal>
  );
}

function ViewId({ patient, id, opening, onClose }) {
  const file = useOpenedFile(opening);
  const [full, setFull] = useState(null); const [problem, setProblem] = useState('');
  const show = () => { setProblem(''); request(API.PATIENTS.ID_NUMBER(patient.id, id.slot), { method: 'POST' }).then(x => setFull(x.number), e => setProblem(e.message)); };
  return (
    <Modal escape title={id.label} sub={`${patient.fullName} · ${patient.patientNo}`} onClose={onClose} footer={<button className="btn" onClick={onClose}>Close</button>}>
      {opening && <FileView file={file} name={`${id.label} of ${patient.fullName}`} short />}
      <div className="row" style={{ justifyContent: 'space-between' }}><div><div className="sub sm">ID number</div><div className="nm num" style={{ fontSize: 16 }} aria-live="polite">{full || id.maskedNumber}</div></div>
        <button className="btn sm" onClick={() => (full ? setFull(null) : show())}>{full ? 'Hide full number' : 'Show full number'}</button></div>
      {problem && <div className="al bad" role="alert">{problem}</div>}
      <dl className="kv"><div><dt>Class</dt><dd><ClassTag primary={id.primary} /></dd></div>{id.consentedAt && <div><dt>Agreed to keep a picture</dt><dd>{fullDate(id.consentedAt)}, recorded by {id.consentRecordedBy}</dd></div>}</dl>
      <div className="al info">{id.documentId ? 'Opening this picture and showing the full number are recorded in the audit log.' : 'Showing the full number is recorded in the audit log.'}</div>
    </Modal>
  );
}
