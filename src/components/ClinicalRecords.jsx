import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { readable } from '../format';
import { CLINICAL_RECORD_TYPES } from '../options';
import { useRecord } from '../queries';
import { fullDateTime } from '../time';
import { Card, Empty, Icon, Loaded } from '../ui';
import FormModal from './FormModal';

const FIELDS = [{ k: 'type', label: 'Type', req: true, options: CLINICAL_RECORD_TYPES, full: true }, { k: 'note', label: 'Note', type: 'area', req: true, full: true }];

// Every clinical note of a patient, newest first. Notes are written during an admission, so adding needs an open one.
export default function ClinicalRecords({ patientId, admission }) {
  const { user, can } = useAuth(); const [add, setAdd] = useState(false); const query = useRecord(['patient', String(patientId), 'clinical-records'], API.PATIENTS.CLINICAL_RECORDS(patientId));
  const writes = admission?.status === 'ADMITTED' && can('MEDICAL_RECORDS', 'WRITE') && (user.doctorProfileId || can('MEDICAL_RECORDS', 'MANAGE'));
  return (
    <>
      <Card title="Clinical records" sub="Progress notes, consultations and procedures. Saved notes cannot be changed." pad={false} actions={writes && <button className="btn p sm" onClick={() => setAdd(true)}><Icon n="plus" s />Add progress note</button>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Type</th><th>Note</th><th>Author</th><th>Admission</th></tr></thead><tbody>
          {rows.map(r => <tr key={r.id}><td>{fullDateTime(r.recordedAt)}</td><td>{readable(r.type)}</td><td className="wrap-t pre">{r.note}</td><td>{r.author}</td><td className="ref">{can('ADMISSIONS') ? <Link to={`/inpatients/${r.admissionId}`}>{r.admissionNo}</Link> : r.admissionNo}</td></tr>)}
        </tbody></table></div> : <Empty icon="doc" title="No clinical records yet" />)}</Loaded></Card>
      {add && <FormModal title="Add clinical record" sub={admission.patient.fullName} fields={FIELDS} initial={{ type: 'PROGRESS_NOTE' }} done="Clinical record saved" onClose={() => setAdd(false)}
        toRequest={body => ({ path: API.PATIENTS.CLINICAL_RECORDS(patientId), body: { ...body, admissionId: admission.id } })} />}
    </>
  );
}
