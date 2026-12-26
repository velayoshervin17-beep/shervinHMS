import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { ADMISSION_STATUS, REQUEST_PRIORITY } from '../options';
import { ageSex, bedLabel, readable, roomBed } from '../format';
import { useBack } from '../pageHistory';
import { useAdmission, useAdmissionRequest, useAdmissionRequests, useAdmissions, useChange, useDebounced, useDepartments, useDoctors, useHighlight, useWardOptions, useWards } from '../queries';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import { AdmitPatientForm } from '../components/AdmissionForms';
import AssignBed, { BedChoice } from '../components/AssignBed';
import FormModal from '../components/FormModal';
import { ActHead, Badge, Card, Confirm, Empty, Icon, LoadError, NotFoundOr, PageHead, Pager, RowMenu, Seg, Stat } from '../ui';

const NO_FILTER = { q: '', admittedOn: '', departmentId: '', doctorId: '', wardId: '', status: '' };
const NO_REQUEST_FILTER = { q: '', doctorId: '', priority: '' };
const OPEN = ['REQUESTED'];
const REQUEST_LISTS = { Open: OPEN, Admitted: ['FULFILLED'], Closed: ['REJECTED', 'CANCELLED'], All: [] };
// What staff call each step. A request is open until the patient is admitted.
export const requestStatus = r => ({ REQUESTED: r.reservedBed ? 'Bed Assigned' : 'Requested', FULFILLED: 'Admitted', REJECTED: 'Rejected', CANCELLED: 'Cancelled' })[r.status];
const total = q => q.data?.totalItems ?? '—';

export function AdmissionDashboard() {
  const { can } = useAuth(); const nav = useNavigate(); const wardsOn = can('WARDS_BEDS'); const requestsOn = can('ADMISSION_REQUESTS');
  const [f, setF] = useState(NO_FILTER); const [page, setPage] = useState(0); const q = useDebounced(f.q.trim());
  const set = k => e => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  const { data, error, refetch } = useAdmissions({ ...f, q, page, size: 25 });
  const admitted = useAdmissions({ status: 'ADMITTED', size: 1 }); const pending = useAdmissionRequests({ status: OPEN, size: 1 }, requestsOn);
  const wards = useWards(wardsOn); const doctors = useDoctors(); const departments = useDepartments(); const wardNames = useWardOptions();
  const leaving = a => a.dischargeRequested && can('DISCHARGES'); // the doctor wrote the discharge order
  const beds = k => wards.data?.reduce((n, w) => n + w[k], 0) ?? '—';
  return (
    <>
      <PageHead title="Admissions" sub="Inpatients from admission to discharge">
        {requestsOn && <Link className="btn" to="/admissions/requests">Admission requests</Link>}<Can module="ADMISSIONS" action="WRITE"><Link className="btn p" to="/admissions/new"><Icon n="plus" s />Admit patient</Link></Can></PageHead>
      <div className="stats s4">
        <Stat label="Admitted patients" value={total(admitted)} icon="user" />
        {requestsOn && <Stat label="Open requests" value={total(pending)} icon="clock" tone="o" />}
        {wardsOn && <><Stat label="Available beds" value={beds('available')} icon="bed" tone="g" /><Stat label="Occupied beds" value={beds('occupied')} icon="bed" tone="n" /></>}
      </div>
      <Card pad={false}>
        <div className="flt">
          <div className="search"><Icon n="search" s /><input aria-label="Search admissions" placeholder="Search patient or admission no." value={f.q} onChange={set('q')} /></div>
          <input type="date" aria-label="Admitted on" className="in" value={f.admittedOn} onChange={set('admittedOn')} />
          <select className="in" aria-label="Department" value={f.departmentId} onChange={set('departmentId')}><option value="">All departments</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select className="in" aria-label="Physician" value={f.doctorId} onChange={set('doctorId')}><option value="">All physicians</option>{doctors.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select className="in" aria-label="Ward" value={f.wardId} onChange={set('wardId')}><option value="">All wards</option>{wardNames.data?.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          <select className="in" aria-label="Status" value={f.status} onChange={set('status')}><option value="">All statuses</option>{ADMISSION_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        {!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading admissions…</div>)
          : data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Admission no.</th><th>Patient</th><th>Age / Sex</th><th>Admitted</th><th>Physician</th><th>Bed</th><th>Status</th><ActHead /></tr></thead><tbody>
            {data.items.map(a => <tr key={a.id} className="clk" onClick={() => nav(`/inpatients/${a.id}`)}>
              <td className="ref"><Link to={`/inpatients/${a.id}`}>{a.admissionNo}</Link></td><td className="nm">{a.patient.fullName}<div className="sub sm">{a.patient.patientNo}</div></td><td>{ageSex(a.patient)}</td><td>{fullDateTime(a.admittedAt)}</td><td>{a.attendingDoctor}{a.department && <div className="sub sm">{a.department}</div>}</td>
              <td>{roomBed(a.location)}<div className="sub sm">{a.location.ward}</div></td><td><Badge s={readable(a.status)} />{leaving(a) && <div style={{ marginTop: 4 }}><Badge s="Discharge ordered" /></div>}</td>
              <td className="act"><RowMenu label={`Actions for ${a.patient.fullName}`} items={[
                ['Show admission', () => nav(`/inpatients/${a.id}`)],
                ...(leaving(a) && can('DISCHARGES', 'MANAGE') ? [['Discharge patient', () => nav(`/inpatients/${a.id}?tab=Discharge`)]] : [])]} /></td></tr>)}
          </tbody></table></div><Pager data={data} onPage={setPage} /></>
          : <Empty icon="search" title={Object.values(f).some(Boolean) ? 'No admissions match these filters' : 'No admissions yet'} body={Object.values(f).some(Boolean) ? 'Clear a filter to see more.' : undefined} />}
      </Card>
    </>
  );
}

export function RequestTable({ query, onPage, empty, mark }) {
  const nav = useNavigate(); const { data, error, refetch } = query;
  if (!data) return error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading requests…</div>;
  if (!data.items.length && !mark?.record) return <Empty icon="clip" title="No requests here" body={empty} />;
  return <><div className="tw"><table className="tbl"><thead><tr><th>Request</th><th>Requested</th><th>Patient</th><th>Physician</th><th>Reason</th><th>Ward</th><th>Priority</th><th>Status</th></tr></thead><tbody>
    {(mark ? mark.rows(data.items) : data.items).map(r => <tr key={r.id} {...mark?.row(r.id)} className="clk" onClick={() => nav(`/admissions/requests/${r.id}`)}><td className="ref"><Link to={`/admissions/requests/${r.id}`}>#{r.id}</Link></td><td>{fullDateTime(r.requestedAt)}</td><td className="nm">{r.patient.fullName}<div className="sub sm">{r.patient.patientNo}</div></td><td>{r.requestingDoctor}</td><td>{r.reason || '—'}</td><td>{r.requestedWard || 'Any'}</td><td><Badge s={readable(r.priority)} /></td><td><Badge s={requestStatus(r)} /></td></tr>)}
  </tbody></table></div><Pager data={data} onPage={onPage} /></>;
}

// A notification opens this page with ?open=ID. key starts it again for another request.
export function AdmissionRequests() {
  const mark = useHighlight('admission-request', API.ADMISSION_REQUESTS.DETAIL);
  if (mark.id && !mark.record && !mark.error) return <div className="loading">Loading request…</div>;
  return <RequestList key={mark.id} mark={mark} />;
}

function RequestList({ mark }) {
  const { user, can } = useAuth(); const listOf = r => Object.keys(REQUEST_LISTS).find(k => REQUEST_LISTS[k].includes(r.status)); const here = mark.record && listOf(mark.record);
  const [list, setList] = useState(here || 'Open'); const [page, setPage] = useState(0);
  const [f, setF] = useState(NO_REQUEST_FILTER); const q = useDebounced(f.q.trim()); const doctors = useDoctors(); const filtered = Object.values(f).some(Boolean);
  const set = k => e => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  const query = useAdmissionRequests({ ...f, q, status: REQUEST_LISTS[list], page, size: 25 });
  return (
    <>
      <PageHead title="Admission requests" sub="Doctors request admission. Admission staff assign a bed and admit the patient.">{can('ADMISSION_REQUESTS', 'WRITE') && user.doctorProfileId && <Link className="btn p" to="/doctor/request"><Icon n="plus" s />Request admission</Link>}</PageHead>
      <Card pad={false}>
        <div className="flt"><Seg items={Object.keys(REQUEST_LISTS)} value={list} onChange={x => { setList(x); setPage(0); }} />
          <div className="search"><Icon n="search" s /><input aria-label="Search requests by patient" placeholder="Search patient name or ID" value={f.q} onChange={set('q')} /></div>
          <select className="in" aria-label="Physician" value={f.doctorId} onChange={set('doctorId')}><option value="">All physicians</option>{doctors.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <select className="in" aria-label="Priority" value={f.priority} onChange={set('priority')}><option value="">All priorities</option>{REQUEST_PRIORITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <RequestTable query={query} onPage={setPage} mark={list === here && page === 0 && !filtered ? mark : undefined} empty={filtered ? `No request in this list matches the filters. Clear a filter${list === 'All' ? '' : ' or choose All'}.` : 'New admission requests from doctors appear in this list.'} />
      </Card>
    </>
  );
}

const STEPS = [['Requested', 'Doctor submitted'], ['Bed Assigned', 'Held for the patient'], ['Admitted', 'The doctor is notified']];
const ASK = {
  reject: { title: 'Reject this request?', body: 'The doctor is notified. A new request is needed to admit this patient later.', confirmLabel: 'Reject request' },
};

export function RequestDetails() {
  const { id } = useParams(); const { can } = useAuth(); const { toast } = useStore();
  const { data: r, error, refetch } = useAdmissionRequest(id); const [pick, setPick] = useState(false); const [ask, setAsk] = useState(null); const [cancel, setCancel] = useState(false); const [err, setErr] = useState('');
  const change = useChange({ onSuccess: () => { setPick(false); setErr(''); }, onError: e => setErr(e.message) });
  if (!r) return error ? <NotFoundOr error={error} retry={refetch} title="Request not found" /> : <div className="loading">Loading request…</div>;
  const manage = can('ADMISSION_REQUESTS', 'MANAGE'); const open = OPEN.includes(r.status); const status = requestStatus(r); const cur = STEPS.findIndex(s => s[0] === status);
  const send = (path, method, body, done) => { setErr(''); change.mutate({ path, method, body }, { onSuccess: () => toast(done) }); };
  const assign = { request: r, busy: change.isPending, error: err, onPick: b => send(API.ADMISSION_REQUESTS.RESERVED_BED(id), 'PUT', { bedId: b.bedId }, 'Bed assigned') };
  return (
    <>
      <PageHead title={`Admission request #${r.id}`} sub={`Requested ${fullDateTime(r.requestedAt)} by ${r.requestingDoctor}`}><Badge s={status} /></PageHead>
      {cur >= 0 && <div className="flow">{STEPS.map((s, i) => <div key={s[0]} className={`fs ${i < cur || status === 'Admitted' ? 'done' : i === cur ? 'cur' : ''}`}><b>{s[0]}</b><span className="sub">{s[1]}</span></div>)}</div>}
      <div className="split r380">
        <div className="col" style={{ gap: 20 }}>
          <Card title="Doctor's request"><dl className="kv">{[['Patient', <Link key="p" to={`/patients/${r.patientId}`}>{r.patient.fullName} ({r.patient.patientNo})</Link>], ['Age / Sex', ageSex(r.patient)], ['Requesting physician', r.requestingDoctor], ['Department', r.department], ['Reason for admission', r.reason], ['Provisional diagnosis', r.provisionalDiagnosis], ['Requested ward', r.requestedWard || 'Any'], ['Level of care', readable(r.levelOfCare)], ['Priority', <Badge key="b" s={readable(r.priority)} />], ['Special instructions', r.instructions]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl></Card>
          {open && (r.reservedBed ? <Card title="Bed"><div className="row"><span className="ic g"><Icon n="bed" s /></span><div><b>{bedLabel(r.reservedBed)}</b><div className="sub sm">Held for this patient. It becomes Occupied when they are admitted.</div></div><span className="sp" />{manage && <button className="btn" onClick={() => { setErr(''); setPick(true); }}>Change bed</button>}</div></Card>
            : manage && <Card title="Assign a bed" sub="Beds that are free now"><div className="col"><BedChoice {...assign} saveLabel="Assign bed" /></div></Card>)}
        </div>
        <Card title="Next step"><div className="col">
          {!open ? <><div className="sub">This request is {status.toLowerCase()}.{status === 'Rejected' && r.decidedBy && ` Rejected by ${r.decidedBy}, ${fullDateTime(r.decidedAt)}.`}</div>{r.cancelReason && <dl className="kv"><div><dt>Reason for cancelling</dt><dd>{r.cancelReason}</dd></div></dl>}{r.admissionId && can('ADMISSIONS') && <Link className="btn p" to={`/inpatients/${r.admissionId}`}>Open admission</Link>}</>
            : !manage ? <div className="al info">Admission staff process this request.</div> : <>
              <div className="sub">{r.reservedBed ? 'The bed is held for this patient. Admit when they arrive.' : 'Choose a free bed under Assign a bed. Then you can admit the patient.'}</div>
              {r.reservedBed && can('ADMISSIONS', 'WRITE') && <Link className="btn p" to={`/admissions/new?request=${r.id}`}>Admit patient</Link>}
              <button className="btn" disabled={change.isPending} onClick={() => setAsk('reject')}>Reject</button>
              <button className="btn d" disabled={change.isPending} onClick={() => setCancel(true)}>Cancel request</button></>}
          {err && !pick && <div className="al bad" role="alert">{err}</div>}
        </div></Card>
      </div>
      {pick && <AssignBed title="Change bed" patient={r.patient} {...assign} saveLabel="Assign bed" onClose={() => { setPick(false); setErr(''); }} />}
      {ask && <Confirm {...ASK[ask]} danger onCancel={() => setAsk(null)} onConfirm={() => { setAsk(null); send(API.ADMISSION_REQUESTS.REJECT(id), 'POST', undefined, 'Request rejected'); }} />}
      {cancel && <FormModal title="Cancel this admission request?" sub="A reserved bed goes back to Available." saveLabel="Cancel request" closeLabel="Keep request" danger done="Request cancelled" onClose={() => setCancel(false)}
        fields={[{ k: 'reason', label: 'Reason for cancelling', type: 'area', req: true, full: true, maxLength: 500 }]} toRequest={body => ({ path: API.ADMISSION_REQUESTS.CANCEL(id), body })} />}
    </>
  );
}

// With ?request=ID the form starts from an open request. Without it, staff admit the patient directly.
export function AdmitForm() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const { back } = useBack(); const ends = { onClose: back, onSaved: a => nav(`/admissions/confirmed/${a.id}`, { replace: true }) }; const requestId = sp.get('request'); const { data: r, error, refetch } = useAdmissionRequest(requestId);
  if (!requestId) return <AdmitPatientForm {...ends} />;
  if (!r) return error ? <NotFoundOr error={error} retry={refetch} title="Request not found" /> : <div className="loading">Loading request…</div>;
  if (!OPEN.includes(r.status)) return <Empty icon="clip" title="This request cannot be admitted" body={`It is ${requestStatus(r).toLowerCase()}. Only open requests can be admitted.`} action={<Link className="btn" to={`/admissions/requests/${r.id}`}>Open the request</Link>} />;
  return <AdmitPatientForm req={r} {...ends} />;
}

export function AdmissionConfirmed() {
  const { id } = useParams(); const { data: a, error, refetch } = useAdmission(id);
  if (!a) return error ? <NotFoundOr error={error} retry={refetch} title="Admission not found" /> : <div className="loading">Loading admission…</div>;
  return (
    <div className="card cp" style={{ maxWidth: 720, margin: '0 auto', width: '100%' }}><div className="empty">
      <div className="eic" style={{ background: 'var(--green-l)', color: 'var(--green)' }}><Icon n="check" /></div>
      <h1 className="h1">Patient admitted</h1><div className="sub">{a.patient.fullName} is now an inpatient. The bed is marked Occupied.</div>
      <dl className="kv c3" style={{ textAlign: 'left', margin: '12px 0' }}>{[['Admission no.', a.admissionNo], ['Patient', `${a.patient.fullName} (${a.patient.patientNo})`], ['Bed', bedLabel(a.location)], ['Attending', a.attendingDoctor], ['Admitted', fullDateTime(a.admittedAt)], ['Next step', 'Nurse supervisor assigns a nurse']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="row"><Link className="btn" to="/admissions">Back to admissions</Link><Can module="NURSE_ASSIGNMENTS" action="WRITE"><Link className="btn" to="/nursing/assignments">Assign nurse</Link></Can><Link className="btn p" to={`/inpatients/${a.id}`}>Open admission</Link></div>
    </div></div>
  );
}
