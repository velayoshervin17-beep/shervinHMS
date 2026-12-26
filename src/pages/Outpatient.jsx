import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { API } from '../constant';
import { clock, FLAG_TONE, fullDate, readable, todayInput } from '../format';
import { useChange, useDebounced, useDoctors, useOutpatientHistory, useOutpatientVisit, useOutpatientVisits, usePatient, usePatientPhoto, useRecord } from '../queries';
import { fullDateTime } from '../time';
import { useStore } from '../store';
import { ActHead, Avatar, Badge, Card, Empty, Field, Icon, Loaded, Modal, NotFoundOr, PageHead, Pager, RowMenu, Seg, Tabs } from '../ui';
import Consultations from './outpatient/Consultations';
import Overview from './outpatient/Overview';
import Prescriptions from './outpatient/Prescriptions';
import Vitals from './outpatient/Vitals';

const STATUSES = { All: '', 'In progress': 'IN_PROGRESS', Completed: 'COMPLETED', Cancelled: 'CANCELLED' };
const opdPath = v => `/outpatient/${v.id}`;
const when = v => `${fullDate(v.appointmentDate)}, ${clock(v.appointmentTime)}`;

// All outpatient visits, with the same search and page structure as the other lists.
export function OutpatientVisits() {
  const auth = useAuth(); const nav = useNavigate(); const doctors = useDoctors();
  const [sp, setSp] = useSearchParams(); const get = (k, otherwise = '') => sp.get(k) ?? otherwise;
  const f = { from: get('from', todayInput()), to: get('to', todayInput()), q: get('q'), department: get('department'), doctorId: get('doctor', String(auth.user.doctorProfileId || '')), status: get('status') };
  const [text, setText] = useState(f.q); const q = useDebounced(text.trim()); const page = Number(get('page', '0')) || 0;
  const show = (change, at = 0) => { const { doctorId: doctor, ...rest } = { ...f, q: text.trim(), ...change }; setSp({ ...rest, doctor, page: String(at) }, { replace: true }); };
  const set = k => e => show({ [k]: e.target.value });
  const filter = { ...f, q, page: q === f.q ? page : 0, size: 25 };
  const query = useOutpatientVisits(filter);
  const clear = () => { setText(''); setSp({ from: '', to: '', doctor: '' }, { replace: true }); };
  const filtered = Boolean(f.from || f.to || q || f.department || f.doctorId || f.status);
  const departments = [...new Set((doctors.data || []).map(d => d.department).filter(Boolean))].sort();
  const listed = (doctors.data || []).filter(d => !f.department || d.department === f.department);
  return (
    <>
      <PageHead title="OPD visits" sub="Outpatient consultations, prescriptions and vital signs. Start a visit from a checked-in appointment.">
        <Link className="btn" to="/appointments">Appointments</Link>
      </PageHead>
      <Card pad={false}>
        <div className="flt lab-f">
          <Field label="Search"><input className="in wide" type="search" placeholder="Name, patient ID, phone or visit number" value={text} onChange={e => setText(e.target.value)} onBlur={() => q !== f.q && show({})} /></Field>
          <Field label="From"><input type="date" className="in" value={f.from} max={f.to || undefined} onChange={set('from')} /></Field>
          <Field label="To"><input type="date" className="in" value={f.to} min={f.from || undefined} onChange={set('to')} /></Field>
          <Field label="Department"><select className="in" value={f.department} onChange={e => show({ department: e.target.value, doctorId: '' })}><option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Doctor"><select className="in" value={f.doctorId} onChange={set('doctorId')}><option value="">All doctors</option>{listed.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Seg items={Object.keys(STATUSES)} value={Object.keys(STATUSES).find(k => STATUSES[k] === f.status)} onChange={k => show({ status: STATUSES[k] })} />
          {filtered && <button className="btn g sm" onClick={clear}>Clear filters</button>}</div>
        <Loaded query={query}>{data => (data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Visit</th><th>Date</th><th>Patient</th><th>Doctor</th><th>Appointment</th><th>Status</th><ActHead /></tr></thead><tbody>
          {data.items.map(v => <tr key={v.id} className="clk" onClick={() => nav(opdPath(v))}><td className="ref"><Link to={opdPath(v)} onClick={e => e.stopPropagation()}>{v.visitNo}</Link><div className="sub sm">Started {fullDateTime(v.startedAt)}</div></td>
            <td>{when(v)}</td><td className="nm">{v.patientName}<div className="sub sm">{v.patientNo}</div></td>
            <td>{v.doctor}<div className="sub sm">{v.department}</div></td>
            <td className="ref"><Link to={`/appointments/${v.appointmentId}`} onClick={e => e.stopPropagation()}>{v.appointmentNo}</Link></td>
            <td><Badge s={readable(v.status)} />{v.completedAt && <div className="sub sm">{fullDateTime(v.completedAt)}</div>}</td>
            <td className="act"><RowMenu label={`Actions for ${v.visitNo}`} items={[
              ['Open OPD visit', () => nav(opdPath(v))],
              ['Open appointment', () => nav(`/appointments/${v.appointmentId}`)],
              ...(auth.can('PATIENTS') ? [['Open patient record', () => nav(`/patients/${v.patientId}`)]] : []),
            ]} /></td></tr>)}
        </tbody></table></div><Pager data={data} onPage={n => show({}, n)} /></>
          : filtered ? <Empty icon="search" title="No OPD visits match" body="Change the filters, or clear them to see every visit." action={<button className="btn" onClick={clear}>Clear filters</button>} />
            : <Empty icon="steth" title="No OPD visits yet" body="Open a checked-in appointment and start an OPD visit to write notes and prescriptions." action={<Link className="btn" to="/appointments">Go to appointments</Link>} />)}</Loaded>
      </Card>
    </>
  );
}

const TABS = ['Overview', 'Consultations', 'Prescriptions', 'Vital signs'];

export function OutpatientVisit() {
  const { id } = useParams();
  return /^\d+$/.test(id) ? <Profile key={id} id={id} /> : <Empty title="OPD visit not found" />;
}

function Profile({ id }) {
  const auth = useAuth(); const { toast } = useStore();
  const [sp, setSp] = useSearchParams(); const [confirm, setConfirm] = useState(false);
  const { data: visit, error, refetch } = useOutpatientVisit(id);
  const patient = usePatient(auth.can('PATIENTS') ? visit?.patientId : undefined);
  const photo = usePatientPhoto(visit?.patientId, Boolean(visit) && auth.can('PATIENTS'));
  const history = useOutpatientHistory(visit?.patientId);
  const flags = useRecord(['patient', String(visit?.patientId), 'active-flags'], API.PATIENTS.FLAGS(visit?.patientId), Boolean(visit) && auth.can('MEDICAL_RECORDS'));
  const complete = useChange({ onSuccess: () => { toast('OPD visit completed', visit.visitNo); setConfirm(false); } });
  if (!visit) return error ? <NotFoundOr error={error} retry={refetch} title="OPD visit not found" /> : <div className="loading">Loading OPD visit…</div>;
  const tab = TABS.find(t => t === sp.get('tab')) || 'Overview';
  const go = t => setSp({ tab: t }, { replace: true });
  const open = visit.status === 'IN_PROGRESS';
  // Matches OutpatientVisitServiceImpl: only the visit's doctor or a MANAGE user can complete it;
  // any active doctor (or MANAGE user) can sign notes and prescriptions.
  const ownDoctor = Boolean(auth.user.doctorProfileId) && auth.user.doctorProfileId === visit.doctorProfileId;
  const manage = auth.can('OUTPATIENT_VISITS', 'MANAGE');
  const canComplete = open && (ownDoctor || manage);
  const canWriteClinic = open && auth.can('OUTPATIENT_VISITS', 'WRITE') && (Boolean(auth.user.doctorProfileId) || manage);
  const canVitals = open && auth.can('OUTPATIENT_VISITS', 'WRITE');
  const name = TABS.find(t => t === tab) || 'Overview';
  return (
    <>
      <div className="card"><div className="cp col" style={{ gap: 16 }}>
        <div className="row" style={{ alignItems: 'flex-start' }}><Avatar name={visit.patientName} src={photo} tone="lg b" />
          <div className="col" style={{ gap: 2 }}><div className="row"><h1 className="h1">{visit.patientName}</h1><Badge s={readable(visit.status)} /></div>
            <div className="sub">{visit.patientNo} · {visit.visitNo} · {when(visit)} · {visit.doctor}</div></div>
          <span className="sp" />
          {canComplete && <button className="btn p" onClick={() => setConfirm(true)}><Icon n="check" s />Complete visit</button>}
          {auth.can('PATIENTS') && <Link className="btn" to={`/patients/${visit.patientId}`}>Patient record</Link>}
          <Link className="btn" to={`/appointments/${visit.appointmentId}`}>Appointment</Link>
        </div>
        {flags.error && <div className="al bad" role="alert">Allergies and flags did not load. Check the patient record before giving treatment.</div>}
        {flags.data?.length > 0 && <div className="flags">{flags.data.map(f => <span key={f.id} className={`flagc ${FLAG_TONE[f.type]}`}>{f.label}</span>)}</div>}
      </div><Tabs tabs={TABS} value={name} onChange={go} /></div>
      {!open && <div className="al info">This OPD visit is closed. Its notes, prescriptions and readings can be read but not changed.</div>}
      {name === 'Overview' && <Overview visit={visit} patient={patient.data} history={history} />}
      {name === 'Consultations' && <Consultations visit={visit} open={open} canWrite={canWriteClinic} />}
      {name === 'Prescriptions' && <Prescriptions visit={visit} history={history} open={open} canWrite={canWriteClinic} />}
      {name === 'Vital signs' && <Vitals visit={visit} open={open} canWrite={canVitals} />}
      {confirm && <Modal title="Complete this OPD visit?" sub={visit.visitNo} size="narrow" escape onClose={() => setConfirm(false)}
        footer={<><button className="btn" onClick={() => setConfirm(false)}>Go back</button><button className="btn p" disabled={complete.isPending} onClick={() => complete.mutate({ path: API.OUTPATIENT_VISITS.COMPLETE(visit.id) })}>Complete visit</button></>}>
        <div className="sub">The appointment is marked completed as well. The visit’s notes, prescriptions and readings stay available. You need at least one consultation note.</div>
        {complete.error && <div className="al bad" role="alert">{complete.error.message}</div>}
      </Modal>}
    </>
  );
}
