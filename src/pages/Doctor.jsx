import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Can, useAuth } from '../auth';
import { bedLabel, dayOfStay } from '../format';
import { useBack } from '../pageHistory';
import { useAdmissionRequests, useAdmissions } from '../queries';
import { RequestAdmissionForm } from '../components/AdmissionForms';
import { Card, Empty, Icon, LoadError, PageHead, Pager, Stat } from '../ui';
import { RequestTable } from './Admissions';

export function DoctorInpatients() {
  const { user } = useAuth(); const nav = useNavigate(); const doctorId = user.doctorProfileId; const [page, setPage] = useState(0); const [reqPage, setReqPage] = useState(0);
  const { data, error, refetch } = useAdmissions({ doctorId, status: 'ADMITTED', page, size: 25 });
  const requests = useAdmissionRequests({ doctorId, page: reqPage, size: 10 }); const pending = useAdmissionRequests({ doctorId, status: 'REQUESTED', size: 1 });
  return (
    <>
      <PageHead title="My inpatients" sub="Patients under your care" role="Doctor"><Can module="ADMISSION_REQUESTS" action="WRITE"><Link className="btn p" to="/doctor/request"><Icon n="plus" s />Request admission</Link></Can></PageHead>
      <div className="stats s4"><Stat label="My inpatients" value={data?.totalItems ?? '—'} icon="bed" /><Stat label="My open requests" value={pending.data?.totalItems ?? '—'} icon="clip" tone="o" /></div>
      <Card title="Patients" pad={false}>{!data ? (error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading patients…</div>)
        : data.items.length ? <><div className="tw"><table className="tbl"><thead><tr><th>Patient</th><th>Bed</th><th>Day</th><th>Reason</th><th>Provisional diagnosis</th><th>Nurse now</th></tr></thead><tbody>
          {data.items.map(a => <tr key={a.id} className="clk" onClick={() => nav(`/inpatients/${a.id}`)}><td className="nm"><Link to={`/inpatients/${a.id}`}>{a.patient.fullName}</Link><div className="sub sm">{a.admissionNo}</div></td><td>{bedLabel(a.location)}</td><td>{dayOfStay(a.admittedAt)}</td><td>{a.reason || '—'}</td><td>{a.provisionalDiagnosis || '—'}</td><td>{a.nursesOnDuty.join(', ') || <span className="bd pending">{a.nurses.length ? 'No nurse now' : 'Unassigned'}</span>}</td></tr>)}
        </tbody></table></div><Pager data={data} onPage={setPage} /></> : <Empty icon="bed" title="No inpatients under your care" />}</Card>
      <Card title="My admission requests" pad={false}><RequestTable query={requests} onPage={setReqPage} empty="Requests you send appear here." /></Card>
    </>
  );
}

export function RequestAdmission() {
  const nav = useNavigate(); const { back } = useBack();
  return <RequestAdmissionForm onClose={back} onSaved={r => nav(`/admissions/requests/${r.id}`, { replace: true })} />;
}
