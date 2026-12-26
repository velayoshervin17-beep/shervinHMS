import { useState } from 'react';
import { useAuth } from '../auth';
import { API } from '../constant';
import { fullDate } from '../format';
import { useChange, useRecord } from '../queries';
import { useStore } from '../store';
import { Confirm, Loaded } from '../ui';
import MatchCompare, { MatchFlags } from './MatchCompare';
import PatientForm, { NEW_PATIENT } from './PatientForm';

// Patient records that may be the guest of this online booking. Staff compare IDs; nothing is linked by itself.
// Pass query when the appointment page already fetched the matches, so the banner, badge and card share one request.
export default function PatientMatches({ appointment: a, query: given }) {
  const { can } = useAuth(); const { toast } = useStore(); const [compare, setCompare] = useState(null); const [chosen, setChosen] = useState(null); const [add, setAdd] = useState(false);
  const own = useRecord(['appointments', a.id, 'patient-matches'], API.APPOINTMENTS.PATIENT_MATCHES(a.id), !given);
  const query = given || own;
  const link = useChange({ onSuccess: x => toast('Appointment linked', `${x.patientName} · ${x.patientNo}`) });
  const linkTo = patientId => link.mutate({ path: API.APPOINTMENTS.LINK_PATIENT(a.id), body: { patientId } });
  const canLink = can('APPOINTMENTS', 'WRITE');
  const guest = { ...NEW_PATIENT, firstName: a.guestFirstName, middleName: a.guestMiddleName, lastName: a.guestLastName, dateOfBirth: a.guestBirthDate, sex: a.guestSex || NEW_PATIENT.sex, phone: a.guestPhone, address: a.guestAddress, bloodType: a.guestBloodType };
  return (
    <div className="col">
      <Loaded query={query}>{list => (list.length ? list.map(p => (
        <div key={p.patientId} className="match">
          <div className="row"><div><b>{p.patientName}</b><div className="sub sm">{[p.patientNo, fullDate(p.dateOfBirth), p.phone, p.bloodType].filter(Boolean).join(' · ')}</div></div><span className="sp" />
            <button type="button" className="btn sm p" onClick={() => setCompare(p)}>Compare record</button>
            {canLink && <button type="button" className="btn sm" disabled={link.isPending} onClick={() => setChosen(p)}>Link to this patient</button>}</div>
          <MatchFlags fields={p.fields} />
        </div>)) : <p className="sub">No patient record matches this guest.</p>)}</Loaded>
      {canLink && can('PATIENTS', 'WRITE') && query.data && <div><button type="button" className={`btn sm${query.data.length ? '' : ' p'}`} disabled={link.isPending} onClick={() => setAdd(true)}>Create patient</button></div>}
      {link.error && <div className="al bad" role="alert">{link.error.message}</div>}
      {compare && <MatchCompare appointment={a} match={compare} canLink={canLink} linkPending={link.isPending}
        onLink={() => { setChosen(compare); setCompare(null); }} onClose={() => setCompare(null)} />}
      {chosen && <Confirm title={`Link to ${chosen.patientName}?`} body={`Appointment ${a.appointmentNo} will belong to patient ${chosen.patientNo}. Check the patient's ID first. This cannot be changed later.`} confirmLabel="Link patient" onCancel={() => setChosen(null)} onConfirm={() => { linkTo(chosen.patientId); setChosen(null); }} />}
      {add && <PatientForm patient={guest} onClose={() => setAdd(false)} onSaved={p => { setAdd(false); linkTo(p.id); }} />}
    </div>
  );
}
