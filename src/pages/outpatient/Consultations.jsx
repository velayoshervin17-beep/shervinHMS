import { useState } from 'react';
import { API } from '../../constant';
import { readable } from '../../format';
import { CLINICAL_RECORD_TYPES } from '../../options';
import { useRecord } from '../../queries';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Card, Empty, Icon, Loaded } from '../../ui';

const FIELDS = [
  { k: 'type', label: 'Type', req: true, options: CLINICAL_RECORD_TYPES },
  { k: 'diagnosis', label: 'Diagnosis', req: true, type: 'area', full: true },
  { k: 'plan', label: 'Plan', type: 'area', full: true },
  { k: 'note', label: 'Consultation note', req: true, type: 'area', full: true },
];

// Consultation notes written during this OPD visit. Notes are signed and cannot be changed afterwards.
export default function Consultations({ visit, open, canWrite }) {
  const [add, setAdd] = useState(false);
  const query = useRecord(['outpatient-visit', String(visit.id), 'consultations'], API.OUTPATIENT_VISITS.CONSULTATIONS(visit.id));
  return (
    <>
      <Card title="Consultation notes" sub="Diagnosis, plan and note for this visit. Saved notes cannot be changed." pad={false}
        actions={open && canWrite && <button className="btn p sm" onClick={() => setAdd(true)}><Icon n="plus" s />Add consultation note</button>}>
        <Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Type</th><th>Diagnosis</th><th>Plan</th><th>Note</th><th>Author</th></tr></thead><tbody>
          {rows.map(r => <tr key={r.id}><td>{fullDateTime(r.recordedAt)}</td><td>{readable(r.type)}</td><td className="wrap-t">{r.diagnosis}</td><td className="wrap-t">{r.plan || '—'}</td><td className="wrap-t pre">{r.note}</td><td>{r.author}</td></tr>)}
        </tbody></table></div> : <Empty icon="doc" title="No consultation notes yet" body={open ? 'Write a note before completing the visit.' : 'No notes were written during this visit.'} />)}</Loaded>
      </Card>
      {add && <FormModal title="Add consultation note" sub={visit.visitNo} fields={FIELDS} initial={{ type: 'CONSULTATION' }}
        saveLabel="Save note" done="Consultation note saved" onClose={() => setAdd(false)}
        note={() => <div className="hint">Saved under your name. It cannot be changed afterwards.</div>}
        toRequest={body => ({ path: API.OUTPATIENT_VISITS.CONSULTATIONS(visit.id), body })} />}
    </>
  );
}
