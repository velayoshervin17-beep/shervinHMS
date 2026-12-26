import { useState } from 'react';
import { ageSex, bedFit, bedName, readable } from '../format';
import { useFreeBeds } from '../queries';
import { Badge, LoadError, Modal } from '../ui';

const RANK = { yes: 0, unknown: 1, no: 2 };
const people = sexes => [...new Set(sexes)].map(s => { const n = sexes.filter(x => x === s).length; return `${n} ${readable(s).toLowerCase()} patient${n === 1 ? '' : 's'}`; }).join(', ');
const note = r => (!r ? 'There is no doctor’s request, so beds are not matched to a level of care.' : !r.levelOfCare ? 'The doctor did not set a level of care, so beds are not matched to it.'
  : r.levelOfCare === 'CLOSE_MONITORING' ? 'Rooms do not record close monitoring. Check with the ward.' : 'Matched to the level of care by the room and ward type in Ward & room setup.');

// Choose a free bed for a new patient. Each row says where the bed is and whether it suits the patient, best match first.
// request: the admission request, if there is one. Its own reserved bed can be chosen again. The backend checks the choice.
export function BedChoice({ request: r, saveLabel, onPick, onCancel, busy, error }) {
  const free = useFreeBeds(r?.id); const [picked, setPicked] = useState(r?.reservedBed?.bedId ?? null);
  if (!free.data) return free.error ? <LoadError error={free.error} retry={free.refetch} /> : <div className="loading">Checking beds…</div>;
  const rows = free.data.beds.map(b => ({ ...b, fit: bedFit(b, r?.levelOfCare), asked: Boolean(r) && b.wardId === r.requestedWardId }));
  rows.sort((a, b) => RANK[a.fit.is] - RANK[b.fit.is] || b.asked - a.asked); const bed = rows.find(b => b.id === picked);
  const buttons = <div className="row"><span className="sp" />{onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}<button type="button" className="btn p" disabled={busy || !bed} onClick={() => onPick({ bedId: bed.id, bed: bed.number, room: bed.room, wardId: bed.wardId, ward: bed.ward })}>{saveLabel}</button></div>;
  if (!rows.length) return <><div className="al warn">No bed is free right now. Mark a cleaned bed as available, or wait for a discharge.</div>{onCancel && buttons}</>;
  return (
    <>
      {r?.requestedWardId && !rows.some(b => b.asked) && <div className="al warn">{r.requestedWard} has no free bed. Choose a bed in another ward, or wait.</div>}
      <div className="tw fbeds"><table className="tbl"><thead><tr><th>Bed</th><th>Room</th><th>Ward</th><th>In the room</th><th>For this patient</th></tr></thead><tbody>
        {rows.map(b => <tr key={b.id} className={`clk${b.id === picked ? ' on' : ''}`} onClick={() => setPicked(b.id)}>
          <td className="nm"><label className="radio" onClick={e => e.stopPropagation()}><input type="radio" name="free-bed" checked={b.id === picked} onChange={() => setPicked(b.id)} aria-label={`${bedName(b.number)}, room ${b.room}, ${b.ward}`} />{bedName(b.number)}</label></td>
          <td>Room {b.room}<div className="sub sm">{b.roomType || 'Type not set'}</div></td><td>{b.ward}<div className="sub sm">{[b.floor, b.wardType].filter(Boolean).join(' · ')}</div></td><td>{b.roommates.length ? people(b.roommates) : 'No one'}</td>
          <td><div className="row" style={{ gap: 6 }}>{b.id === r?.reservedBed?.bedId && <span className="bd bs-b">Assigned now</span>}{b.asked && <span className="bd bs-o">Requested ward</span>}{b.fit.text && <span className={`bd ${b.fit.is === 'yes' ? 'bs-g' : 'bs-a'}`}>{b.fit.text}</span>}{!b.asked && !b.fit.text && b.id !== r?.reservedBed?.bedId && '—'}</div></td></tr>)}
      </tbody></table></div>
      <div className="sub sm">{note(r)}</div>
      {error && <div className="al bad" role="alert">{error}</div>}
      {buttons}
    </>
  );
}

export default function AssignBed({ title, patient: p, request: r, onClose, ...choice }) {
  return (
    <Modal title={title} sub={p && `${p.fullName} · ${ageSex(p)}`} size="lg" onClose={onClose}>
      {r && <dl className="kv c3">{[['Requested ward', r.requestedWard || 'Any'], ['Level of care', readable(r.levelOfCare)], ['Priority', <Badge key="p" s={readable(r.priority)} />]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>}
      <BedChoice request={r} onCancel={onClose} {...choice} />
    </Modal>
  );
}
