import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { ALLERGY_SEVERITY, HISTORY_TYPES, PATIENT_FLAGS } from '../options';
import { age, ageSex, bedLabel, cancellation, clock, FLAG_TONE, fullDate, readable } from '../format';
import { useAdmissionRequests, useAdmissions, useAppointments, useChange, useDebounced, usePatient, usePatientPhoto, usePatients, useRecord } from '../queries';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import { AdmitPatientForm, RequestAdmissionForm } from '../components/AdmissionForms';
import ClinicalRecords from '../components/ClinicalRecords';
import Documents from '../components/Documents';
import OutpatientHistory from '../components/OutpatientHistory';
import PatientForm, { NEW_PATIENT } from '../components/PatientForm';
import PatientIds from '../components/PatientIds';
import ProfilePhoto from '../components/ProfilePhoto';
import { Badge, Card, Details, Empty, Field, Icon, LoadError, Loaded, Modal, NotFoundOr, PageHead, Pager, RowMenu, Tabs, ActHead } from '../ui';

export function PatientList() {
  const { toast } = useStore(); const nav = useNavigate(); const { can } = useAuth();
  const [q, setQ] = useState(''); const [page, setPage] = useState(0); const [add, setAdd] = useState(false); const [dialog, setDialog] = useState(null); const close = () => setDialog(null);
  const text = useDebounced(q.trim()); const { data, error, refetch } = usePatients({ q: text, page, size: 25 });
  const ids = data?.items || [];
  const admitted = useAdmissions({ status: 'ADMITTED', patientId: ids.map(p => p.id), size: 25 }, can('ADMISSIONS') && ids.length > 0);
  // The admission actions wait until it is known who is admitted and who has an open request.
  const asks = can('ADMISSION_REQUESTS', 'WRITE'); const admits = can('ADMISSIONS', 'WRITE'); const seesRequests = can('ADMISSION_REQUESTS');
  const requests = useAdmissionRequests({ status: 'REQUESTED', patientId: ids.map(p => p.id), size: 25 }, seesRequests && (asks || admits) && ids.length > 0);
  const known = (!can('ADMISSIONS') || (admitted.data && !admitted.isPlaceholderData)) && (!seesRequests || (requests.data && !requests.isPlaceholderData));
  const actions = p => {
    const view = ['View record', () => nav(`/patients/${p.id}`)]; if (!known || stay[p.id] || p.status !== 'ACTIVE') return [view];
    const req = requests.data?.items.find(r => r.patientId === p.id); const open = kind => () => setDialog({ kind, patient: p, req });
    return [
      view,
      req && ['Open admission request', () => nav(`/admissions/requests/${req.id}`)],
      asks && !req && ['Request admission', open('request')],
      admits && ['Admit patient', open('admit')],
    ].filter(Boolean);
  };
  const stay = Object.fromEntries((admitted.data?.items || []).map(a => [a.patientId, a]));
  return (
    <>
      <PageHead title="Patients" sub="Registered patients. Registration is separate from admission."><Can module="PATIENTS" action="WRITE"><button className="btn p" onClick={() => setAdd(true)}><Icon n="plus" s />Register patient</button></Can></PageHead>
      <Card pad={false}>
        <div className="flt"><div className="search"><Icon n="search" s /><input aria-label="Search patients" placeholder="Search by name or patient ID" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} /></div></div>
        {!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading patients…</div>)
          : ids.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Patient ID</th><th>Name</th><th>Age / Sex</th><th>Contact</th><th>Blood type</th>{can('ADMISSIONS') && <th>Inpatient</th>}<th>Status</th><ActHead /></tr></thead><tbody>
            {ids.map(p => <tr key={p.id} className="clk" onClick={() => nav(`/patients/${p.id}`)}><td className="ref">{p.patientNo}</td><td className="nm"><Link to={`/patients/${p.id}`}>{p.fullName}</Link></td><td>{ageSex(p)}</td><td>{p.phone}</td><td>{p.bloodType || '—'}</td>
              {can('ADMISSIONS') && <td>{stay[p.id] ? <span className="tag">{bedLabel(stay[p.id].location)}</span> : <span className="sub">—</span>}</td>}<td><Badge s={readable(p.status)} /></td>
              <td className="act"><RowMenu label={`Actions for ${p.fullName}`} items={actions(p)} /></td></tr>)}
          </tbody></table></div><Pager data={data} onPage={setPage} /></>
          : <Empty icon="search" title={text ? 'No patients match' : 'No patients yet'} body={text ? 'Try another name or ID, or register a new patient.' : 'Register the first patient to start.'} />}
      </Card>
      {dialog?.kind === 'request' && <RequestAdmissionForm dialog patient={dialog.patient} onClose={close} onSaved={close} />}
      {dialog?.kind === 'admit' && <AdmitPatientForm dialog patient={dialog.patient} req={dialog.req} onClose={close} onSaved={close} />}
      {add && <PatientForm patient={NEW_PATIENT} onClose={() => setAdd(false)} onSaved={p => { toast('Patient registered', `${p.fullName} · ${p.patientNo}`); nav(`/patients/${p.id}`); }} />}
    </>
  );
}

// The three kinds of medical record: where each is saved and which fields it has.
const KINDS = {
  allergy: { name: 'allergy', list: API.PATIENTS.ALLERGIES, item: API.PATIENTS.ALLERGY, blank: { allergen: '', reaction: '', severity: 'MODERATE', active: true }, fields: [['allergen', 'Allergen', 150, true], ['reaction', 'Reaction', 255], ['severity', 'Severity', ALLERGY_SEVERITY]] },
  flag: { name: 'patient flag', list: API.PATIENTS.FLAGS, item: API.PATIENTS.FLAG, blank: { type: 'FALL', label: '', active: true }, fields: [['type', 'Type', PATIENT_FLAGS], ['label', 'Label', 160, true]] },
  history: { name: 'medical history', list: API.PATIENTS.MEDICAL_HISTORY, item: API.PATIENTS.MEDICAL_HISTORY_ITEM, blank: { type: 'CHRONIC_CONDITION', condition: '', since: '', notes: '' }, fields: [['type', 'Type', HISTORY_TYPES], ['condition', 'Condition', 255, true], ['since', 'Since', 30], ['notes', 'Notes', 4000]] },
};

function RecordForm({ patientId, kind, record, onClose }) {
  const k = KINDS[kind]; const { toast } = useStore(); const [v, setV] = useState({ ...k.blank, ...record }); const [err, setErr] = useState({});
  const save = useChange({ onSuccess: () => { toast('Saved'); onClose(); }, onError: e => setErr({ form: e.message }) });
  const submit = ev => {
    ev.preventDefault(); const missing = k.fields.filter(([f, , , req]) => req === true && !v[f]?.trim());
    setErr(Object.fromEntries(missing.map(([f, label]) => [f, `Enter the ${label.toLowerCase()}`]))); if (missing.length) return;
    save.mutate({ path: v.id ? k.item(patientId, v.id) : k.list(patientId), method: v.id ? 'PUT' : 'POST', body: v });
  };
  return (
    <Modal title={`${v.id ? 'Edit' : 'Add'} ${k.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn p" form="record-form" disabled={save.isPending}>Save</button></>}>
      <form id="record-form" className="fg c2" onSubmit={submit}>
        {k.fields.map(([f, label, rule, req]) => <Field key={f} label={label} req={req} error={err[f]} full={rule >= 4000}>{Array.isArray(rule)
          ? <select className="in" value={v[f]} onChange={e => setV({ ...v, [f]: e.target.value })}>{rule.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          : rule >= 4000 ? <textarea className="in" maxLength={rule} value={v[f] || ''} onChange={e => setV({ ...v, [f]: e.target.value })} />
          : <input className="in" maxLength={rule} value={v[f] || ''} onChange={e => setV({ ...v, [f]: e.target.value })} />}</Field>)}
        {v.id && 'active' in k.blank && <Field label="Status"><select className="in" value={String(v.active)} onChange={e => setV({ ...v, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>}
      </form>
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Modal>
  );
}

function Records({ title, kind, query, cols, empty, onEdit }) {
  const { can } = useAuth(); const { data, error, refetch } = query; const edit = can('MEDICAL_RECORDS', 'WRITE');
  return (
    <Card title={title} pad={false} actions={can('MEDICAL_RECORDS', 'WRITE') && <button className="btn sm" onClick={() => onEdit({ kind })}><Icon n="plus" s />Add</button>}>
      {!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading…</div>) : data.length
        ? <div className="tw"><table className="tbl"><thead><tr>{cols.map(([h]) => <th key={h}>{h}</th>)}{edit && <ActHead />}</tr></thead><tbody>{data.map(r => <tr key={r.id}>{cols.map(([h, show]) => <td key={h}>{show(r) || '—'}</td>)}{edit && <td className="act"><RowMenu label={`Actions for ${r.allergen || r.label || r.condition}`} items={[['Edit', () => onEdit({ kind, record: r })]]} /></td>}</tr>)}</tbody></table></div>
        : <Empty title={empty} />}
    </Card>
  );
}

const active = r => <Badge s={r.active ? 'Active' : 'Inactive'} />;

export function PatientProfile() {
  const { id } = useParams(); const { can } = useAuth(); const { toast } = useStore(); const medical = can('MEDICAL_RECORDS');
  const { data: p, error, refetch } = usePatient(id); const [tab, setTab] = useState('Overview'); const [edit, setEdit] = useState(false); const [form, setForm] = useState(null);
  const photo = usePatientPhoto(id, true);
  const allergies = useRecord(['patient', id, 'allergies'], `${API.PATIENTS.ALLERGIES(id)}?includeInactive=true`, medical);
  const flags = useRecord(['patient', id, 'flags'], `${API.PATIENTS.FLAGS(id)}?includeInactive=true`, medical);
  const history = useRecord(['patient', id, 'history'], API.PATIENTS.MEDICAL_HISTORY(id), medical);
  const stays = useAdmissions({ patientId: id, size: 50 }, can('ADMISSIONS'));
  if (!p) return error ? <NotFoundOr error={error} retry={refetch} title="Patient not found" /> : <div className="loading">Loading patient…</div>;
  const tabs = [['Overview'], ['Allergies & flags', 'MEDICAL_RECORDS'], ['Medical history', 'MEDICAL_RECORDS'], ['Clinical records', 'MEDICAL_RECORDS'], ['Outpatient visits', 'OUTPATIENT_VISITS'], ['Documents', 'MEDICAL_RECORDS'], ['Appointments', 'APPOINTMENTS'], ['Admissions', 'ADMISSIONS']].filter(([, m]) => !m || can(m)).map(([name]) => name);
  const current = stays.data?.items.find(a => a.status === 'ADMITTED'); const shown = (flags.data || []).filter(f => f.active);
  const listed = (query, pick) => (query.error ? 'Did not load' : !query.data ? 'Loading…' : pick(query.data).join(', ') || 'None recorded');
  return (
    <>
      <div className="card"><div className="cp"><div className="pbar">
        <ProfilePhoto name={p.fullName} sub={`${p.fullName} · ${p.patientNo}`} src={photo} owner={{ patientId: p.id }} canEdit={can('PATIENTS', 'WRITE')} note="Patient photos are private. Only signed-in staff who can open this patient see them." /><div><h1 className="h1">{p.fullName}</h1><div className="sub">{[p.patientNo, `${age(p.dateOfBirth)} yrs`, readable(p.sex), p.bloodType && `Blood ${p.bloodType}`].filter(Boolean).join(' · ')}</div></div>
        <span className="sp" /><div className="row" style={{ flexWrap: 'wrap' }}><Badge s={readable(p.status)} />{can('PATIENTS', 'WRITE') && <button className="btn" onClick={() => setEdit(true)}>Edit</button>}
        {current && <Link className="btn p" to={`/inpatients/${current.id}`}>Open inpatient profile</Link>}</div>
      </div>{shown.length > 0 && <div className="flags" style={{ marginTop: 14 }}>{shown.map(f => <span key={f.id} className={`flagc ${FLAG_TONE[f.type]}`}>{f.label}</span>)}</div>}</div>
        <Tabs tabs={tabs} value={tab} onChange={setTab} /></div>
      {tab === 'Overview' && can('PATIENT_IDS') && <PatientIds patient={p} />}
      {tab === 'Overview' && <div className={medical || can('ADMISSIONS') ? 'split' : ''}>
        <div className="stack">
          <Card title="Personal information"><Details cols="c4" of={[['Patient ID', p.patientNo], ['First name', p.firstName], ['Middle name', p.middleName || p.middleInitial], ['Last name', p.lastName], ['Suffix', p.suffix], ['Date of birth', fullDate(p.dateOfBirth)], ['Age', `${age(p.dateOfBirth)} years`], ['Sex', readable(p.sex)], ['Blood type', p.bloodType], ['Contact number', p.phone], ['Registered', fullDate(p.registeredOn)]]} /></Card>
          <Card title="Address"><Details cols="c1" of={[['Home address', p.address]]} /></Card>
          <Card title="Emergency contact"><Details of={[['Contact person', p.emergencyContact], ['Contact number', p.emergencyContactPhone]]} /></Card>
        </div>
        <div className="stack">
          {can('ADMISSIONS') && <Card title="Current hospital information" sub={current && 'Active admission'}>{current
            ? <Details cols="c1" of={[['Status', <Badge key="s" s={readable(current.status)} />], ['Admission no.', <Link key="n" to={`/inpatients/${current.id}`}>{current.admissionNo}</Link>], ['Admitted', fullDateTime(current.admittedAt)], ['Reason', current.reason], ['Provisional diagnosis', current.provisionalDiagnosis], ['Attending physician', current.attendingDoctor], ['Department', current.department], ['Bed', bedLabel(current.location)]]} />
            : <div className="sub">{stays.error ? 'Did not load.' : stays.data ? 'Not admitted.' : 'Loading…'}</div>}</Card>}
          {medical && <Card title="Medical alerts"><Details cols="c1" of={[['Known allergies', listed(allergies, all => all.filter(x => x.active).map(x => `${x.allergen} (${readable(x.severity).toLowerCase()})`))], ['Chronic conditions', listed(history, all => all.filter(x => x.type === 'CHRONIC_CONDITION').map(x => (x.since ? `${x.condition} (${x.since})` : x.condition)))], ['Special precautions', listed(flags, all => all.filter(x => x.active && x.type !== 'ALLERGY').map(x => x.label))]]} /></Card>}
        </div>
      </div>}
      {tab === 'Allergies & flags' && <>
        <Records title="Allergies" kind="allergy" query={allergies} empty="No allergies recorded" onEdit={setForm} cols={[['Allergen', r => <b>{r.allergen}</b>], ['Reaction', r => r.reaction], ['Severity', r => readable(r.severity)], ['Status', active]]} />
        <Records title="Patient flags" kind="flag" query={flags} empty="No flags" onEdit={setForm} cols={[['Flag', r => <b>{r.label}</b>], ['Type', r => readable(r.type)], ['Status', active]]} /></>}
      {tab === 'Medical history' && <Records title="Medical history" kind="history" query={history} empty="No medical history recorded" onEdit={setForm} cols={[['Condition', r => <b>{r.condition}</b>], ['Type', r => readable(r.type)], ['Since', r => r.since], ['Notes', r => r.notes], ['Recorded by', r => r.recordedBy]]} />}
      {tab === 'Clinical records' && <ClinicalRecords patientId={id} />}
      {tab === 'Outpatient visits' && <OutpatientHistory patientId={id} />}
      {tab === 'Documents' && <Documents owner={{ patientId: p.id }} who={`${p.fullName} · ${p.patientNo}`} admissions={stays.data?.items} canWrite={can('MEDICAL_RECORDS', 'WRITE')} />}
      {tab === 'Appointments' && <PatientAppointments id={id} />}
      {tab === 'Admissions' && (stays.error && !stays.data ? <LoadError error={stays.error} retry={stays.refetch} /> : <Table empty="No admissions" rows={(stays.data?.items || []).map(a => ({ key: a.id, link: <Link to={`/inpatients/${a.id}`} className="ref">{a.admissionNo}</Link>, at: fullDateTime(a.admittedAt), out: fullDateTime(a.dischargedAt), reason: a.reason, doc: a.attendingDoctor, st: <Badge s={readable(a.status)} /> }))}
        cols={[['link', 'Admission'], ['at', 'Admitted'], ['out', 'Discharged'], ['reason', 'Reason'], ['doc', 'Physician'], ['st', 'Status']]} />)}
      {edit && <PatientForm patient={p} onClose={() => setEdit(false)} onSaved={() => { toast('Patient saved'); setEdit(false); }} />}
      {form && <RecordForm patientId={id} {...form} onClose={() => setForm(null)} />}
    </>
  );
}

const PatientAppointments = ({ id }) => <Loaded query={useAppointments({ patientId: id, size: 50 })}>{data => <Table empty="No appointments" rows={data.items.map(a => ({ key: a.id, when: <Link to={`/appointments/${a.id}`}>{fullDate(a.date)}, {clock(a.time)}</Link>, doc: a.doctor, type: readable(a.type), reason: a.reason, st: <><Badge s={readable(a.status)} />{cancellation(a) && <div className="sub sm">{cancellation(a)}</div>}</> }))}
  cols={[['when', 'Date and time'], ['doc', 'Doctor'], ['type', 'Type'], ['reason', 'Reason'], ['st', 'Status']]} />}</Loaded>;

export function Table({ rows, cols, empty = 'Nothing here yet', onRow }) {
  if (!rows.length) return <div className="card"><Empty title={empty} /></div>;
  return <div className="card"><div className="tw"><table className="tbl"><thead><tr>{cols.map(c => <th key={c[0]}>{c[1]}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={r.key || r.id || i} className={onRow ? 'clk' : ''} onClick={onRow ? () => onRow(r) : undefined}>{cols.map(c => <td key={c[0]} style={c[2]} className={c[0] === 'id' ? 'ref' : ''}>{r[c[0]] ?? '—'}</td>)}</tr>)}</tbody></table></div></div>;
}
