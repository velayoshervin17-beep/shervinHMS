import { useState } from 'react';
import { Can, useAuth } from '../auth';
import { useAlerts } from '../queries';
import { Card, Empty, Icon, Loaded, PageHead, Pager, Seg, Stat } from '../ui';
import AlertTable from '../components/AlertTable';
import ReportConcern, { UrgentNote } from '../components/ReportConcern';

const FILTERS = { Open: ['NEW', 'ACKNOWLEDGED', 'UNDER_REVIEW'], New: 'NEW', Acknowledged: 'ACKNOWLEDGED', 'Under review': 'UNDER_REVIEW', Resolved: 'RESOLVED', All: '' };
const MINE = 'Assigned to me'; const EVERY = 'All patients';

function Count({ status, doctorId, ...stat }) {
  return <Stat {...stat} value={useAlerts({ status, doctorId, size: 1 }).data?.totalItems ?? '—'} />;
}

export default function Alerts() {
  const { user } = useAuth(); const [scope, setScope] = useState(user.doctorProfileId ? MINE : EVERY); const doctorId = scope === MINE ? user.doctorProfileId : '';
  const [filter, setFilter] = useState('Open'); const [page, setPage] = useState(0); const [report, setReport] = useState(false);
  const query = useAlerts({ status: FILTERS[filter], doctorId, page, size: 25 });
  const pick = set => x => { set(x); setPage(0); };
  return (
    <>
      <PageHead title="Patient alerts" sub="Concerns reported about admitted patients"><Can module="PATIENT_ALERTS" action="WRITE"><button className="btn o" onClick={() => setReport(true)}><Icon n="alert" s />Report patient concern</button></Can></PageHead>
      <div className="stats s4"><Count label="New" status="NEW" doctorId={doctorId} icon="bell" tone="r" /><Count label="Acknowledged" status="ACKNOWLEDGED" doctorId={doctorId} icon="check" tone="o" /><Count label="Under review" status="UNDER_REVIEW" doctorId={doctorId} icon="steth" /><Count label="Resolved" status="RESOLVED" doctorId={doctorId} icon="check" tone="g" /></div>
      {query.data?.items.some(x => x.urgent && x.status === 'NEW') && <UrgentNote />}
      <Card pad={false}>
        <div className="flt">{user.doctorProfileId && <Seg items={[MINE, EVERY]} value={scope} onChange={pick(setScope)} />}<Seg items={Object.keys(FILTERS)} value={filter} onChange={pick(setFilter)} /></div>
        <Loaded query={query}>{data => (data.items.length ? <><AlertTable alerts={data.items} showPatient /><Pager data={data} onPage={setPage} /></> : <Empty icon="bell" title="No alerts here" body="Reported concerns appear in this list." />)}</Loaded>
      </Card>
      {report && <ReportConcern onClose={() => setReport(false)} />}
    </>
  );
}
