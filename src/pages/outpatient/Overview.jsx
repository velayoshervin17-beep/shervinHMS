import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Can, useAuth } from '../../auth';
import { fullDateTime } from '../../time';
import { clock, fullDate, readable } from '../../format';
import { RequestAdmissionForm } from '../../components/AdmissionForms';
import OutpatientHistory from '../../components/OutpatientHistory';
import { Badge, Card, Details, Icon } from '../../ui';

// Visit details, the admission handoff, and the patient's full OPD history (visits, notes, prescriptions).
export default function Overview({ visit, patient, history }) {
  const { can } = useAuth(); const [request, setRequest] = useState(false);
  return (
    <div className="stack">
      <Card title="OPD visit" sub={`Started ${fullDateTime(visit.startedAt)}${visit.completedAt ? ` · Completed ${fullDateTime(visit.completedAt)}` : ''}`}>
        <Details of={[
          ['Visit no.', visit.visitNo],
          ['Status', <Badge key="s" s={readable(visit.status)} />],
          ['Appointment', <Link key="a" to={`/appointments/${visit.appointmentId}`}>{visit.appointmentNo}</Link>],
          ['Scheduled', `${fullDate(visit.appointmentDate)}, ${clock(visit.appointmentTime)}`],
          ['Doctor', visit.doctor],
          ['Department', visit.department],
          ['Patient', can('PATIENTS') ? <Link key="p" to={`/patients/${visit.patientId}`}>{visit.patientName} · {visit.patientNo}</Link> : `${visit.patientName} · ${visit.patientNo}`],
        ]} />
        {visit.status === 'IN_PROGRESS' && patient && <Can module="ADMISSION_REQUESTS" action="WRITE"><div className="row" style={{ marginTop: 14 }}>
          <button className="btn o" onClick={() => setRequest(true)}><Icon n="bed" s />Request admission</button>
          <span className="sub sm">Sends a request to admission staff. The OPD visit stays open.</span>
        </div></Can>}
      </Card>
      <OutpatientHistory history={history} visitId={visit.id} />
      {request && patient && <Can module="ADMISSION_REQUESTS" action="WRITE"><RequestAdmissionForm dialog patient={patient} onClose={() => setRequest(false)} onSaved={() => setRequest(false)} /></Can>}
    </div>
  );
}
