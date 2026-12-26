import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { request } from '../api';
import { useAuth } from '../auth';
import { API } from '../constant';
import { ROOM_TYPES } from '../options';
import { useWardBeds, useWards } from '../queries';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import { Badge, Card, PageHead, Modal, Field, Icon, Seg, Empty, LoadError, ActHead, RowMenu } from '../ui';

const STATUS = { OCCUPIED: 'Occupied', RESERVED: 'Reserved', AVAILABLE: 'Available', CLEANING: 'Cleaning', MAINTENANCE: 'Maintenance' };
const BED_CLASS = { AVAILABLE: 'b-av', OCCUPIED: 'b-oc', RESERVED: 'b-rs', MAINTENANCE: 'b-mt', CLEANING: 'b-cl' };
const COLORS = { OCCUPIED: '#3B82F6', RESERVED: '#8B5CF6', AVAILABLE: '#22C55E', CLEANING: '#F59E0B', MAINTENANCE: '#94A3B8' };
const FREE_NOTE = { AVAILABLE: 'Ready for a patient', CLEANING: 'Turnover after discharge', MAINTENANCE: 'Not usable', OCCUPIED: 'In use', RESERVED: 'Held for an admission request' };
const bedCount = n => `${n} ${n === 1 ? 'bed' : 'beds'}`;
const share = (n, total) => (total ? n / total * 100 : 0);

// Every ward change answers with the ward as it is now.
function useWardChange(options) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }) => request(path, { method, body }),
    onSettled: () => client.invalidateQueries({ queryKey: ['wards'] }),
    ...options,
  });
}

const Legend = () => <div className="legend">{Object.entries(COLORS).map(([k, c]) => <span key={k}><i className="sw" style={{ background: c }} />{STATUS[k]}</span>)}</div>;

export function WardOverview() {
  const { can } = useAuth(); const { data: wards, error, refetch } = useWards(); const setup = can('WARD_ROOM_SETUP');
  if (!wards) return error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading wards…</div>;
  const active = wards.filter(w => w.active);
  return (
    <>
      <PageHead title="Wards & beds" sub="Select a ward to see its rooms and beds.">{setup && <Link className="btn" to="/wards/manage"><Icon n="cog" s />Ward & room setup</Link>}</PageHead>
      {active.length ? <><Legend /><div className="grid3">{active.map(w => {
        const pct = Math.round(share(w.occupied, w.beds)); const tone = pct >= 85 ? 'var(--red)' : pct >= 70 ? 'var(--orange-m)' : 'var(--teal)';
        return <Link key={w.id} to={`/wards/${w.id}`} className="card cp col" style={{ color: 'inherit', gap: 14 }}>
          <div className="row"><span className="ic"><Icon n="bed" s /></span><div><b>{w.name}</b><div className="sub sm">{[w.floor, bedCount(w.beds)].filter(Boolean).join(' · ')}</div></div><span className="sp" /><b style={{ color: tone, fontSize: 22 }}>{pct}%</b></div>
          <div className="occ">{['occupied', 'reserved', 'cleaning', 'maintenance'].map(s => <i key={s} style={{ width: `${share(w[s], w.beds)}%`, background: COLORS[s.toUpperCase()] }} />)}</div>
          <dl className="kv c3">{[['Total', w.beds], ['Occupied', w.occupied], ['Reserved', w.reserved], ['Available', w.available], ['Cleaning', w.cleaning], ['Maintenance', w.maintenance]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </Link>; })}</div></>
        : <Empty icon="bed" title="No wards yet" body={setup ? 'Add the first ward, then its rooms and beds.' : 'An administrator adds wards, rooms and beds.'} action={setup && <Link className="btn p" to="/wards/manage">Set up wards</Link>} />}
    </>
  );
}

export function WardLayout() {
  const { id } = useParams(); const { can } = useAuth(); const { toast } = useStore(); const nav = useNavigate();
  const { data, error, refetch } = useWardBeds(id); const [sel, setSel] = useState(null); const [f, setF] = useState('All');
  const change = useWardChange({ onSuccess: () => toast('Bed status saved'), onError: e => toast('Not saved', e.message, 'bad') });
  if (!data) return error ? (error.status === 404 || error.status === 400 ? <Empty icon="bed" title="Ward not found" /> : <LoadError error={error} retry={refetch} />) : <div className="loading">Loading beds…</div>;
  const { ward, rooms } = data;
  const room = rooms.find(r => r.beds.some(b => b.id === sel)); const bed = room?.beds.find(b => b.id === sel); const who = bed?.occupant;
  const shown = rooms.map(r => ({ ...r, beds: r.beds.filter(b => f === 'All' || STATUS[b.status] === f) })).filter(r => r.beds.length);
  const setStatus = status => change.mutate({ path: API.BEDS.STATUS(bed.id), method: 'PATCH', body: { status } });
  return (
    <>
      <PageHead title={ward.name} sub={[ward.floor, bedCount(ward.beds), `${ward.available} available`].filter(Boolean).join(' · ')}><Link className="btn" to="/wards">All wards</Link></PageHead>
      <div className="row"><Seg items={['All', 'Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance']} value={f} onChange={setF} /><span className="sp" /><Legend /></div>
      <div className="split r380">
        <div className="col" style={{ gap: 14 }}>
          {shown.map(r => <div key={r.id} className="room"><div className="row"><b>Room {r.number}</b>{r.type && <span className="tag">{r.type}</span>}{!r.active && <Badge s="Inactive" />}</div>
            <div className="beds">{r.beds.map(b => <button key={b.id} type="button" aria-pressed={sel === b.id} className={`bed ${BED_CLASS[b.status]}${sel === b.id ? ' sel' : ''}`} onClick={() => setSel(b.id)}>
              <span className="bn">{b.number}<Badge s={STATUS[b.status]} /></span>
              {b.occupant ? <><b className="sm">{b.occupant.patientName}</b><span className="sub sm">{b.occupant.admissionNo}</span></> : <>{b.reservation && <b className="sm">{b.reservation.patientName}</b>}<span className="sub sm">{FREE_NOTE[b.status]}</span></>}
            </button>)}</div></div>)}
          {!shown.length && <Empty icon="bed" title={f === 'All' ? 'No beds in this ward yet' : `No ${f.toLowerCase()} beds`} />}
        </div>
        <div className="card" style={{ position: 'sticky', top: 20 }}>
          {!bed ? <Empty icon="bed" title="Select a bed" body="Occupied beds show the patient." /> : <>
            <div className="ch"><div><div className="h2">{/^bed/i.test(bed.number) ? bed.number : `Bed ${bed.number}`}</div><div className="sub sm">{ward.name} · Room {room.number}</div></div><Badge s={STATUS[bed.status]} /></div>
            <div className="cp col">
              {who && <><dl className="kv">{[['Patient', who.patientName], ['Admission', who.admissionNo], ['Admitted', fullDateTime(who.admittedAt)], ['Attending', who.attendingDoctor], ['Nurse now', who.nurse || 'No nurse on this shift']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <button className="btn p" onClick={() => nav(`/inpatients/${who.admissionId}`)}>Open inpatient profile</button></>}
              {bed.status === 'RESERVED' && <><div className="sub">{bed.reservation ? `Held for ${bed.reservation.patientName}.` : FREE_NOTE.RESERVED}</div>{bed.reservation && <button className="btn p" onClick={() => nav(`/admissions/requests/${bed.reservation.admissionRequestId}`)}>Open the request</button>}</>}
              {!['OCCUPIED', 'RESERVED'].includes(bed.status) && (can('WARDS_BEDS', 'WRITE') ? <><div className="lab">Bed status</div><div className="row">
                {bed.status !== 'AVAILABLE' && <button className="btn sm p" disabled={change.isPending} onClick={() => setStatus('AVAILABLE')}>{bed.status === 'CLEANING' ? 'Cleaning done: mark available' : 'Mark available'}</button>}
                {bed.status !== 'CLEANING' && <button className="btn sm" disabled={change.isPending} onClick={() => setStatus('CLEANING')}>Mark for cleaning</button>}
                {bed.status !== 'MAINTENANCE' && <button className="btn sm d" disabled={change.isPending} onClick={() => setStatus('MAINTENANCE')}>Under maintenance</button>}
              </div></> : <div className="sub">{FREE_NOTE[bed.status]}</div>)}
            </div></>}
        </div>
      </div>
    </>
  );
}

const PATHS = { ward: API.WARDS, room: API.ROOMS, bed: API.BEDS };

export function WardManage() {
  const { can } = useAuth(); const { toast } = useStore(); const manage = can('WARD_ROOM_SETUP', 'MANAGE');
  const { data: wards, error, refetch } = useWards();
  const [tab, setTab] = useState('Wards'); const [picked, setPicked] = useState(null); const [edit, setEdit] = useState(null); const [err, setErr] = useState('');
  const wardId = picked ?? wards?.[0]?.id; const beds = useWardBeds(tab === 'Wards' ? null : wardId);
  const save = useWardChange({ onSuccess: () => { toast('Saved'); setEdit(null); }, onError: e => setErr(e.message) });
  if (!wards) return error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading wards…</div>;

  const rooms = beds.data?.rooms || []; const kind = tab.slice(0, -1).toLowerCase();
  const open = x => { setErr(''); setEdit(x); }; const set = k => e => setEdit({ ...edit, [k]: e.target.value });
  const canAdd = kind === 'ward' || (kind === 'room' ? wardId : rooms.length);
  const add = () => open(kind === 'ward' ? { kind, name: '', floor: '', type: '', active: true } : kind === 'room' ? { kind, wardId, number: '', type: ROOM_TYPES[0], active: true } : { kind, roomId: rooms[0].id, number: '' });
  const submit = e => {
    e.preventDefault(); const { kind: k, id, ...body } = edit;
    if (!(k === 'ward' ? body.name : body.number).trim()) return setErr(k === 'ward' ? 'Enter the ward name' : `Enter the ${k} number`);
    setErr(''); save.mutate({ path: id ? PATHS[k].DETAIL(id) : PATHS[k].LIST, method: id ? 'PUT' : 'POST', body });
  };
  const rowMenu = x => manage && <RowMenu label={`Actions for ${x.name || x.number}`} items={[['Edit', () => open(x)]]} />;
  const active = <Field label="Status"><select className="in" aria-label="Status" value={String(edit?.active)} onChange={e => setEdit({ ...edit, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>;
  const label = edit?.kind === 'ward' ? 'Ward name' : edit?.kind === 'room' ? 'Room number' : 'Bed number'; const key = edit?.kind === 'ward' ? 'name' : 'number';
  return (
    <>
      <PageHead title="Ward & room setup" sub="Add and edit wards, rooms and beds">{manage && <button className="btn p" disabled={!canAdd} onClick={add}><Icon n="plus" s />Add {kind}</button>}</PageHead>
      <div className="row"><Seg items={['Wards', 'Rooms', 'Beds']} value={tab} onChange={setTab} />
        {tab !== 'Wards' && wards.length > 0 && <select className="in" style={{ width: 'auto' }} aria-label="Ward" value={wardId} onChange={e => setPicked(Number(e.target.value))}>{wards.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}</div>
      {beds.error && !beds.data ? <LoadError error={beds.error} retry={beds.refetch} /> : <Card pad={false}><div className="tw"><table className="tbl">
        {tab === 'Wards' && <><thead><tr><th>Ward</th><th>Floor</th><th>Type</th><th>Rooms</th><th>Beds</th><th>Status</th><ActHead /></tr></thead><tbody>{wards.map(w => <tr key={w.id}><td className="nm">{w.name}</td><td>{w.floor || '—'}</td><td>{w.type || '—'}</td><td>{w.rooms}</td><td>{w.beds}</td><td><Badge s={w.active ? 'Active' : 'Inactive'} /></td><td className="act">{rowMenu({ kind: 'ward', id: w.id, name: w.name, floor: w.floor || '', type: w.type || '', active: w.active })}</td></tr>)}</tbody></>}
        {tab === 'Rooms' && <><thead><tr><th>Room</th><th>Type</th><th>Beds</th><th>Status</th><ActHead /></tr></thead><tbody>{rooms.map(r => <tr key={r.id}><td className="nm">{r.number}</td><td>{r.type || '—'}</td><td>{r.beds.length}</td><td><Badge s={r.active ? 'Active' : 'Inactive'} /></td><td className="act">{rowMenu({ kind: 'room', id: r.id, wardId, number: r.number, type: r.type || '', active: r.active })}</td></tr>)}</tbody></>}
        {tab === 'Beds' && <><thead><tr><th>Bed</th><th>Room</th><th>Status</th><ActHead /></tr></thead><tbody>{rooms.flatMap(r => r.beds.map(b => <tr key={b.id}><td className="nm">{b.number}</td><td>{r.number}</td><td><Badge s={STATUS[b.status]} /></td><td className="act">{rowMenu({ kind: 'bed', id: b.id, roomId: r.id, number: b.number })}</td></tr>))}</tbody></>}
      </table></div>
        {(tab === 'Wards' ? !wards.length : beds.data && !(tab === 'Rooms' ? rooms.length : rooms.some(r => r.beds.length))) && <Empty icon="bed" title={`No ${tab.toLowerCase()} yet`} body={tab === 'Beds' && !rooms.length ? 'Add a room first.' : tab === 'Rooms' && !wards.length ? 'Add a ward first.' : undefined} />}
      </Card>}
      {edit && <Modal title={`${edit.id ? 'Edit' : 'Add'} ${edit.kind}`} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn p" form="ward-form" disabled={save.isPending}>Save</button></>}>
        <form id="ward-form" className="fg c2" onSubmit={submit}>
          {edit.kind === 'bed' && <Field label="Room" req><select className="in" aria-label="Room" value={edit.roomId} disabled={Boolean(edit.id)} onChange={e => setEdit({ ...edit, roomId: Number(e.target.value) })}>{rooms.map(r => <option key={r.id} value={r.id}>{r.number}</option>)}</select></Field>}
          <Field label={label} req error={err}><input className="in" aria-label={label} autoFocus value={edit[key]} onChange={set(key)} /></Field>
          {edit.kind === 'ward' && <><Field label="Floor"><input className="in" aria-label="Floor" value={edit.floor} onChange={set('floor')} /></Field><Field label="Type"><input className="in" aria-label="Type" value={edit.type} onChange={set('type')} /></Field></>}
          {edit.kind === 'room' && <Field label="Room type"><select className="in" aria-label="Room type" value={edit.type} onChange={set('type')}><option value="">Not set</option>{ROOM_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>}
          {edit.kind !== 'bed' && active}
        </form></Modal>}
    </>
  );
}
