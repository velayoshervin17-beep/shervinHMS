import { Link, useNavigate } from 'react-router-dom';
import { ALERT_CATEGORY, bedLabel, readable } from '../format';
import { fullDateTime } from '../time';
import { Badge } from '../ui';

// Alerts as rows. Each one opens its own page.
export default function AlertTable({ alerts, showPatient }) {
  const nav = useNavigate();
  return (
    <div className="tw"><table className="tbl"><thead><tr><th>Alert</th>{showPatient && <><th>Patient</th><th>Bed</th></>}<th>Reported by</th><th>Date & time</th><th>Physician</th><th>Status</th></tr></thead><tbody>
      {alerts.map(x => <tr key={x.id} className={`clk${x.urgent && x.status !== 'RESOLVED' ? ' crit' : ''}`} onClick={() => nav(`/alerts/${x.id}`)}>
        <td className="nm"><Link to={`/alerts/${x.id}`} onClick={e => e.stopPropagation()}>{ALERT_CATEGORY[x.category] || x.category}</Link>{x.urgent && <> <Badge s="Urgent" /></>}</td>
        {showPatient && <><td>{x.patientName}</td><td>{bedLabel(x.location)}</td></>}<td>{x.reportedBy}</td><td>{fullDateTime(x.reportedAt)}</td><td>{x.responsibleDoctor}</td><td><Badge s={readable(x.status)} /></td></tr>)}
    </tbody></table></div>
  );
}
