import { useState } from 'react';
import { bedLabel } from '../format';
import { useAdmissions, useDebounced } from '../queries';
import { Icon, LoadError, Modal } from '../ui';

// Asks for an admitted patient first, then shows children(admission). Skipped when the admission is already known.
export default function WithAdmission({ admission, title, onClose, children }) {
  const [picked, setPicked] = useState(admission || null); const [q, setQ] = useState(''); const text = useDebounced(q.trim());
  const { data, error, refetch } = useAdmissions({ status: 'ADMITTED', q: text, size: 8 }, !picked);
  if (picked) return children(picked);
  return (
    <Modal title={title} sub="Choose the patient" onClose={onClose}>
      <div className="search"><Icon n="search" s /><input aria-label="Search admitted patients" placeholder="Search admitted patients" value={q} onChange={e => setQ(e.target.value)} /></div>
      {!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="sub sm">Loading patients…</div>) : data.items.length
        ? <div className="picks">{data.items.map(a => <button type="button" key={a.id} className="radio" onClick={() => setPicked(a)}><b>{a.patient.fullName}</b><span className="sub sm">{a.patient.patientNo} · {bedLabel(a.location)}</span></button>)}</div>
        : <div className="sub sm">No admitted patient matches.</div>}
    </Modal>
  );
}
