import { useState } from 'react';
import { Link } from 'react-router-dom';
import { request } from '../api';
import { useAuth } from '../auth';
import { API } from '../constant';
import { age, fullDate, readable } from '../format';
import { usePatient, usePatientPhoto, useRecord } from '../queries';
import { openFile } from '../uploads';
import { Details, Loaded, Modal } from '../ui';
import FilePreview, { Picture } from './FilePreview';
import { ClassTag, IdDrawing } from './IdFields';

const FIELDS = { PATIENT_ID: 'Patient ID', FULL_NAME: 'Name', BIRTH_DATE: 'Birth date', PHONE: 'Mobile number', BLOOD_TYPE: 'Blood type' };
const RESULTS = { MATCHED: ['bs-g', 'matched'], DIFFERENT: ['bs-r', 'different'], NOT_COMPARED: ['bs-n', 'not compared'] };
const birth = date => date && `${fullDate(date)} (${age(date)} years)`;

// The five field checks shown on a match row and in the comparison dialog.
export const MatchFlags = ({ fields }) => <div className="flags">{Object.entries(FIELDS).map(([k, label]) => { const [tone, text] = RESULTS[fields[k]]; return <span key={k} className={`bd ${tone}`}>{label}: {text}</span>; })}</div>;

function IdCard({ patientId, id, onOpen }) {
  const [full, setFull] = useState(null); const [problem, setProblem] = useState('');
  const show = () => { setProblem(''); request(API.PATIENTS.ID_NUMBER(patientId, id.slot), { method: 'POST' }).then(x => setFull(x.number), e => setProblem(e.message)); };
  return (
    <div className="idc">
      <div className="hd"><span className="lab">{id.label}</span><ClassTag primary={id.primary} /></div>
      <div className="bot">
        <div className="idpic">{id.documentId ? <IdDrawing /> : <span className="sub sm">No picture</span>}</div>
        <div style={{ minWidth: 0 }}>
          <div className="nm">{id.label}</div>
          <div className="sub num">{full || id.maskedNumber}</div>
          <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            {id.documentId && <button type="button" className="btn sm" onClick={() => onOpen(id)}>View picture</button>}
            <button type="button" className="btn sm" onClick={() => (full ? setFull(null) : show())}>{full ? 'Hide full number' : 'Show full number'}</button>
          </div>
          {problem && <div className="al bad" role="alert" style={{ marginTop: 6 }}>{problem}</div>}
        </div>
      </div>
    </div>
  );
}

// Side-by-side check of the guest's booking details and a candidate patient record, including ID cards and photo.
// Everything is read-only; linking still goes through the appointment's link-patient endpoint on staff confirmation.
export default function MatchCompare({ appointment: a, match: p, canLink, linkPending, onLink, onClose }) {
  const { can } = useAuth(); const [view, setView] = useState(null);
  const canSeeIds = can('PATIENT_IDS', 'VIEW');
  const patient = usePatient(p.patientId);
  const photo = usePatientPhoto(p.patientId, true);
  const ids = useRecord(['patient', String(p.patientId), 'ids'], API.PATIENTS.IDS(p.patientId), canSeeIds);
  // The ID picture opens in FilePreview; the profile photo zooms inline in this dialog.
  const open = id => setView({ id, opening: openFile(() => request(API.DOCUMENTS.LINK(id.documentId), { method: 'POST', body: { patientId: p.patientId } })) });
  const guest = [['Name', [a.guestFirstName, a.guestMiddleName, a.guestLastName].filter(Boolean).join(' ')], ['Date of birth', birth(a.guestBirthDate)], ['Sex', a.guestSex && readable(a.guestSex)], ['Mobile number', a.guestPhone], ['Email', a.guestEmail], ['Blood type', a.guestBloodType], ['Address', a.guestAddress], ['Patient ID given', a.guestPatientIdProvided], ['Visited before', a.guestVisitedBefore && readable(a.guestVisitedBefore)]];
  return (
    <Modal title="Compare patient record" sub={`Guest of ${a.appointmentNo} · candidate ${p.patientNo}`} size="lg" onClose={onClose}
      footer={<>
        {can('PATIENTS') && <Link className="btn" to={`/patients/${p.patientId}`}>Open full patient record</Link>}
        <span className="sp" />
        {canLink && <button type="button" className="btn p" disabled={linkPending} onClick={onLink}>Link to this patient</button>}
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </>}>
      <MatchFlags fields={p.fields} />
      <div className="cmp">
        <section><div className="h3">Guest details (given when booking)</div><Details of={guest} cols="c1" /></section>
        <section>
          <div className="h3">Patient record</div>
          <Loaded query={patient}>{pt => <>
            <div className="row" style={{ marginBottom: 10 }}>
              <div><b>{pt.fullName}</b><div className="sub sm">{[pt.patientNo, `${age(pt.dateOfBirth)} years`, readable(pt.sex)].filter(Boolean).join(' · ')}</div></div>
            </div>
            {photo && <div className="cmp-photo"><div className="sub sm" style={{ marginBottom: 6 }}>Profile photo · use + / − to zoom, scroll to move</div><Picture src={photo} name={`Photo of ${pt.fullName}`} compact /></div>}
            <Details of={[['Name', pt.fullName], ['Patient ID', pt.patientNo], ['Date of birth', birth(pt.dateOfBirth)], ['Sex', readable(pt.sex)], ['Mobile number', pt.phone], ['Blood type', pt.bloodType], ['Address', pt.address], ['Registered', fullDate(pt.registeredOn)]]} cols="c1" />
          </>}</Loaded>
        </section>
      </div>
      <div>
        <div className="h3">ID cards on this patient record</div>
        {canSeeIds ? <>
          <p className="sub sm">Compare with the ID the guest presented and the "Patient ID given" in the booking.</p>
          <Loaded query={ids}>{({ ids: cards }) => cards.length ? <div className="cmp-ids">{cards.map(id => <IdCard key={id.slot} patientId={p.patientId} id={id} onOpen={open} />)}</div>
            : <p className="sub">No ID card is recorded for this patient.</p>}</Loaded>
          <div className="al info">Opening an ID picture or showing the full number is recorded in the audit log.</div>
        </> : <div className="al info">ID cards are hidden by your permissions. Open the full patient record if someone with Patient IDs access can check them.</div>}
      </div>
      {view && <FilePreview title={view.id.label} sub={`${p.patientName} · ${p.patientNo}`} opening={view.opening} onClose={() => setView(null)} />}
    </Modal>
  );
}
