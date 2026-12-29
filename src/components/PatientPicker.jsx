import { useState } from 'react';
import { useAuth } from '../auth';
import { useAdmissionRequests, useAdmissions, useDebounced, usePatients } from '../queries';
import { useStore } from '../store';
import { ageSex, bedLabel } from '../format';
import { Icon } from '../ui';
import PatientForm, { NEW_PATIENT } from './PatientForm';

// What was typed becomes the name on the registration form, unless it was a patient ID.
const nameFrom = text => { if (/\d/.test(text)) return {}; const words = text.split(/\s+/); return words.length > 1 ? { firstName: words.slice(0, -1).join(' '), lastName: words.at(-1) } : { firstName: text }; };

// Search registered patients and choose one, or register a new one. value is the chosen patient record, or null.
// blockAdmitted: a patient who is already admitted is shown with a tag and cannot be chosen.
// blockRequested: the same for a patient with an open admission request.
export default function PatientPicker({ value, onChange, blockAdmitted, blockRequested }) {
  const { can } = useAuth(); const { toast } = useStore(); const [add, setAdd] = useState(false);
  const [q, setQ] = useState(''); const text = useDebounced(q.trim());
  const { data, error } = usePatients({ q: text, size: 8 }, !value && text.length > 1);
  const patientId = (data?.items || []).map(p => p.id); const some = !value && patientId.length > 0;
  const checkStay = Boolean(blockAdmitted) && some && can('ADMISSIONS'); const checkRequest = Boolean(blockRequested) && some && can('ADMISSION_REQUESTS');
  const stays = useAdmissions({ status: 'ADMITTED', patientId, size: 25 }, checkStay);
  const requests = useAdmissionRequests({ status: 'REQUESTED', patientId, size: 25 }, checkRequest);
  const checking = (checkStay && (stays.isPending || stays.isPlaceholderData)) || (checkRequest && (requests.isPending || requests.isPlaceholderData));
  const tagOf = p => {
    const stay = checkStay && stays.data?.items.find(a => a.patientId === p.id);
    if (stay) return `Admitted · ${bedLabel(stay.location)}`;
    return checkRequest && requests.data?.items.some(r => r.patient.id === p.id) ? 'Admission already requested' : null;
  };

  if (value) return <div className="row"><div className="in ro" style={{ flex: 1 }}>{value.fullName} · {value.patientNo} · {ageSex(value)}</div><button type="button" className="btn sm" onClick={() => onChange(null)}>Change</button></div>;
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="search"><Icon n="search" s /><input aria-label="Search registered patients" placeholder="Type a name or patient ID" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="sub sm">Search an existing patient, or register a new one.</div>
      {can('PATIENTS', 'WRITE') && <button type="button" className="reg-new" onClick={() => setAdd(true)}><span className="reg-ic"><Icon n="plus" s /></span><span><b>Register new patient</b><span className="sub sm">Not in the list? Create a patient record now.</span></span></button>}
      {error && <div className="al bad" role="alert">{error.message}</div>}
      {text.length > 1 && data && <div className="picks">
        {data.items.map(p => { const tag = tagOf(p); return (
          <button type="button" key={p.id} className="radio" disabled={checking || Boolean(tag)} onClick={() => onChange(p)}><b>{p.fullName}</b><span className="row">{tag && <span className="tag">{tag}</span>}<span className="sub sm">{p.patientNo} · {ageSex(p)}</span></span></button>); })}
        {!data.items.length && <div className="sub sm">No registered patient matches.</div>}
      </div>}
      {add && <PatientForm patient={{ ...NEW_PATIENT, ...nameFrom(text) }} onClose={() => setAdd(false)} onSaved={p => { setAdd(false); setQ(''); toast('Patient registered', `${p.fullName} · ${p.patientNo}`); onChange(p); }} />}
    </div>
  );
}
