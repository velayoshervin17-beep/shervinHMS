import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API } from '../constant';
import { dateRange, readable, shiftNow, todayInput } from '../format';
import { ABSENCE_TYPES } from '../options';
import { useAuth } from '../auth';
import { useChange, useRecord, withQuery } from '../queries';
import { useStore } from '../store';
import FormModal from '../components/FormModal';
import { ChooseCover, LeaveForm } from '../components/StaffLeaveForms';
import { ActHead, Card, Confirm, Empty, Icon, Loaded, PageHead, RowMenu, Seg, Stat } from '../ui';

const SHOW = { 'Waiting for approval': 'REQUESTED', 'Current and upcoming': 'CURRENT', Ended: 'PAST', 'Declined or cancelled': 'CANCELLED' };
const KINDS = { 'All staff': '', Nurses: 'NURSE', Doctors: 'DOCTOR' };
const TYPES = Object.fromEntries(ABSENCE_TYPES);
const NOTHING = { REQUESTED: ['No requests are waiting'], CURRENT: ['Nobody is on leave', 'Approved leave and emergency absences are listed here.'], PAST: ['Nothing here yet'], CANCELLED: ['Nothing here yet'] };

const useLeave = show => useRecord(['staff-absences', show], withQuery(API.STAFF_ABSENCES.LIST, { show }));
const toMovePath = x => { const { date } = shiftNow(); return `/appointments?toMove=true&doctor=${x.doctorProfileId}&from=${x.firstDay < date ? date : x.firstDay}&to=${x.lastDay}`; };
const shifts = n => `${n} patient ${n === 1 ? 'shift' : 'shifts'}`;
const visits = n => `${n} booked ${n === 1 ? 'appointment' : 'appointments'}`;

function status(x) {
  const { date } = shiftNow();
  if (x.status === 'REQUESTED') return ['Waiting for approval', 'pending'];
  if (x.status === 'DECLINED') return ['Declined', 'noshow'];
  if (x.status === 'CANCELLED') return ['Cancelled', 'cancelled'];
  if (x.lastDay < date) return ['Ended', 'cancelled'];
  return x.firstDay > date ? ['Approved', 'confirmed'] : ['Away now', 'checkedin'];
}
const Status = ({ x }) => { const [label, tone] = status(x); return <><span className={`bd ${tone}`}>{label}</span>{x.declineReason && <div className="sub sm">{x.declineReason}</div>}</>; };

function Needs({ x }) {
  const waiting = x.status === 'REQUESTED';
  if (x.withoutCover) return <span className="bd pending">{shifts(x.withoutCover)} {waiting ? 'to cover' : x.withoutCover === 1 ? 'needs cover' : 'need cover'}</span>;
  if (x.toMove) return <span className="bd pending">{visits(x.toMove)} to move</span>;
  return <span className="sub">Nothing</span>;
}

// Requests to approve, and the days nurses and doctors are away. Supervisors see nurses only.
export default function StaffLeave() {
  const { can } = useAuth(); const { toast } = useStore(); const nav = useNavigate(); const today = shiftNow().date; const [url, setUrl] = useSearchParams(); const decides = can('STAFF_LEAVE', 'MANAGE'); const covers = can('NURSE_ASSIGNMENTS', 'WRITE');
  const show = Object.values(SHOW).includes(url.get('show')) ? url.get('show') : 'CURRENT'; const [kind, setKind] = useState('All staff'); const [q, setQ] = useState(''); const [open, setOpen] = useState(null); const [cover, setCover] = useState(null); const close = () => setOpen(null);
  const query = useLeave(show); const waiting = useLeave('REQUESTED').data?.length; const active = show === 'CURRENT' || show === 'REQUESTED';
  const cancel = useChange({ onSuccess: () => toast('Leave cancelled'), onError: e => toast('Not cancelled', e.message, 'bad') });
  const approve = useChange({ onSuccess: x => { toast('Leave approved', x.withoutCover ? 'The supervisor is notified to choose cover.' : x.toMove ? 'The front desk is notified to move the appointments.' : undefined); }, onError: e => toast('Not approved', e.message, 'bad') });
  const saved = x => { if (x.status !== 'ACTIVE') return; if (x.withoutCover && covers) setCover(x); else if (x.toMove) toast(`${visits(x.toMove)} to move`, 'The front desk is notified.'); };
  const items = x => [
    ...(x.status === 'REQUESTED' && decides ? [['Approve', () => setOpen({ kind: 'approve', x })], ['Decline', () => setOpen({ kind: 'decline', x })]] : []),
    ...(x.status === 'ACTIVE' && x.kind === 'NURSE' && covers ? [['Choose cover', () => setCover(x)]] : []),
    ...(x.kind === 'DOCTOR' && x.toMove && can('APPOINTMENTS') ? [[x.status === 'ACTIVE' ? 'See appointments to move' : 'See their appointments', () => nav(x.status === 'ACTIVE' ? toMovePath(x) : toMovePath(x).replace('toMove=true&', ''))]] : []),
    ...(x.mayChange ? [['Edit', () => setOpen({ kind: 'form', leave: x })], [x.status === 'REQUESTED' ? 'Cancel request' : 'Cancel leave', () => setOpen({ kind: 'cancel', x }), true]] : []),
  ];
  return (
    <>
      <PageHead title="Staff leave" sub={decides ? 'Approve requests, and see who is away and what still needs someone.' : 'See which nurses are away and choose who covers. The administrator approves leave.'}><button className="btn o" onClick={() => setOpen({ kind: 'form' })}><Icon n="plus" s />{decides ? 'Add leave' : 'Ask for leave'}</button></PageHead>
      <Loaded query={query}>{all => { const list = all.filter(x => (!KINDS[kind] || x.kind === KINDS[kind]) && x.name.toLowerCase().includes(q.trim().toLowerCase())); const sum = k => all.reduce((n, x) => n + x[k], 0);
        return <>{show === 'CURRENT' && <div className={`stats ${decides ? '' : 's4'}`}><Stat label="Waiting for approval" value={waiting ?? '—'} icon="clock" tone={waiting ? 'o' : ''} /><Stat label="Away today" value={all.filter(x => x.firstDay <= today).length} icon="user" /><Stat label="Upcoming" value={all.filter(x => x.firstDay > today).length} icon="cal" />
          <Stat label="Patient shifts to cover" value={sum('withoutCover')} icon="alert" tone="o" note="Next 14 days" />{decides && <Stat label="Appointments to move" value={sum('toMove')} icon="swap" tone="o" />}</div>}
        <Card pad={false}><div className="flt"><input className="in" type="search" aria-label="Search by name" placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} />{decides && <Seg items={Object.keys(KINDS)} value={kind} onChange={setKind} />}<Seg items={Object.keys(SHOW)} value={Object.keys(SHOW).find(k => SHOW[k] === show)} onChange={k => setUrl({ show: SHOW[k] }, { replace: true })} /></div>
          {list.length ? <div className="tw"><table className="tbl"><thead><tr><th>Name</th><th>Type</th><th>Dates</th><th>Status</th>{active && <><th>{show === 'REQUESTED' ? 'If approved' : 'Still needed'}</th><ActHead /></>}</tr></thead><tbody>
            {list.map(x => <tr key={x.id}><td className="nm">{x.name}<div className="sub sm">{[readable(x.kind), x.department].filter(Boolean).join(' · ')}</div></td><td className="wrap-t">{TYPES[x.type]}{x.note && <div className="sub sm">{x.note}</div>}</td><td>{dateRange(x.firstDay, x.lastDay)}</td><td className="wrap-t"><Status x={x} /></td>
              {active && <><td><Needs x={x} /></td><td className="act">{items(x).length > 0 && <RowMenu label={`Actions for the leave of ${x.name}`} items={items(x)} />}</td></>}</tr>)}
          </tbody></table></div> : all.length ? <Empty icon="search" title="No leave matches" /> : <Empty icon="cal" title={NOTHING[show][0]} body={NOTHING[show][1]} />}</Card></>; }}</Loaded>
      {open?.kind === 'form' && <LeaveForm leave={open.leave} onClose={close} onSaved={saved} />}
      {open?.kind === 'approve' && <Confirm title={`Approve leave for ${open.x.name}?`} confirmLabel="Approve" onCancel={close} onConfirm={() => { approve.mutate({ path: API.STAFF_ABSENCES.APPROVE(open.x.id) }); close(); }}
        body={<>{dateRange(open.x.firstDay, open.x.lastDay)}. {open.x.withoutCover ? `${shifts(open.x.withoutCover)} in the next 14 days will need cover, and the supervisor is notified.` : open.x.toMove ? `${visits(open.x.toMove)} will need another time, and the front desk is notified.` : 'No patients or appointments are affected so far.'}</>} />}
      {open?.kind === 'decline' && <FormModal title={`Decline leave for ${open.x.name}`} sub={dateRange(open.x.firstDay, open.x.lastDay)} saveLabel="Decline" danger done="Leave declined" onClose={close} fields={[{ k: 'reason', label: 'Reason', type: 'area', req: true, full: true, maxLength: 500, hint: `${open.x.name} sees this reason.` }]} toRequest={body => ({ path: API.STAFF_ABSENCES.DECLINE(open.x.id), body })} />}
      {open?.kind === 'cancel' && <Confirm title={open.x.status === 'REQUESTED' ? 'Cancel this request?' : 'Cancel this leave?'} danger confirmLabel={open.x.status === 'REQUESTED' ? 'Cancel request' : 'Cancel leave'} onCancel={close} onConfirm={() => { cancel.mutate({ path: API.STAFF_ABSENCES.CANCEL(open.x.id) }); close(); }}
        body={open.x.status === 'REQUESTED' ? `${open.x.name} keeps working on these days.` : open.x.kind === 'NURSE' ? `${open.x.name} works their usual shifts on these days again. Cover chosen for this leave ends, and those nurses are notified.` : `${open.x.name} can be booked on these days again.`} />}
      {cover && <ChooseCover leave={cover} onClose={() => setCover(null)} />}
    </>
  );
}

// A doctor or nurse asks for their own leave and sees the answer.
export function MyLeave() {
  const { toast } = useStore(); const query = useRecord(['staff-absences', 'mine'], API.STAFF_ABSENCES.MINE); const [open, setOpen] = useState(null); const close = () => setOpen(null);
  const cancel = useChange({ onSuccess: () => toast('Request cancelled'), onError: e => toast('Not cancelled', e.message, 'bad') });
  return (
    <>
      <PageHead title="My leave" sub="Ask for days off and see the answer. The administrator approves leave."><button className="btn o" onClick={() => setOpen({ kind: 'ask' })}><Icon n="plus" s />Ask for leave</button></PageHead>
      <Card pad={false}><Loaded query={query}>{list => (list.length ? <div className="tw"><table className="tbl"><thead><tr><th>Dates</th><th>Type</th><th>Note</th><th>Status</th><ActHead /></tr></thead><tbody>
        {list.map(x => <tr key={x.id}><td className="nm">{dateRange(x.firstDay, x.lastDay)}</td><td>{TYPES[x.type]}</td><td className="wrap-t">{x.note || '—'}</td><td className="wrap-t"><Status x={x} /></td><td className="act">{x.status === 'REQUESTED' && <RowMenu label={`Actions for leave ${dateRange(x.firstDay, x.lastDay)}`} items={[['Cancel request', () => setOpen({ kind: 'cancel', x }), true]]} />}</td></tr>)}
      </tbody></table></div> : <Empty icon="cal" title="No leave yet" body="Your requests and their answers are listed here." />)}</Loaded></Card>
      {open?.kind === 'ask' && <FormModal title="Ask for leave" saveLabel="Send request" done="Request sent" onClose={close}
        fields={[{ k: 'firstDay', label: 'First day', type: 'date', req: true, min: todayInput() }, { k: 'lastDay', label: 'Last day', type: 'date', req: true, min: todayInput() }, { k: 'note', label: 'Note', type: 'area', full: true, maxLength: 500, hint: 'Optional.' }]}
        note={() => <div className="al info">You keep working on these days until the request is approved. If you cannot come in today, call your supervisor or the administrator.</div>}
        check={v => (v.firstDay && v.lastDay && v.lastDay < v.firstDay ? { lastDay: 'Cannot be before the first day' } : {})} toRequest={body => ({ path: API.STAFF_ABSENCES.MINE, body })} />}
      {open?.kind === 'cancel' && <Confirm title="Cancel this request?" danger confirmLabel="Cancel request" onCancel={close} onConfirm={() => { cancel.mutate({ path: API.STAFF_ABSENCES.CANCEL_MINE(open.x.id) }); close(); }} body={dateRange(open.x.firstDay, open.x.lastDay)} />}
    </>
  );
}
