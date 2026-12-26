import { useState } from 'react';
import { useWardBeds, useWards } from '../queries';
import { Modal, Field, LoadError } from '../ui';

// Choose ward → room → free bed for a transfer. The backend checks the choice again. wardNote shows when another ward is chosen.
export default function BedPicker({ title, sub, wardId, onClose, onPick, needReason, wardNote, confirmLabel, busy, error }) {
  const wards = useWards(); const active = wards.data?.filter(w => w.active) || [];
  const [picked, setPicked] = useState(null); const ward = picked ?? active.find(w => w.id === wardId)?.id ?? active[0]?.id;
  const beds = useWardBeds(ward); const [bed, setBed] = useState(null); const [reason, setReason] = useState(''); const [err, setErr] = useState('');
  const isFree = b => b.status === 'AVAILABLE';
  const rooms = (beds.data?.rooms || []).filter(r => r.active).map(r => ({ ...r, beds: r.beds.filter(isFree) })).filter(r => r.beds.length);
  const go = () => {
    if (!bed) return setErr('Choose a free bed');
    if (needReason && !reason.trim()) return setErr('Enter the reason for the transfer');
    setErr(''); onPick(bed, reason.trim());
  };
  const failed = wards.error || beds.error;
  return (
    <Modal title={title} sub={sub} size="lg" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn p" disabled={busy} onClick={go}>{confirmLabel}</button></>}>
      {failed ? <LoadError error={failed} retry={() => { wards.refetch(); beds.refetch(); }} /> : !wards.data ? <div className="loading">Loading wards…</div> : <>
        <Field label="Ward" req><select className="in" value={ward ?? ''} onChange={e => { setPicked(Number(e.target.value)); setBed(null); }}>{active.map(w => <option key={w.id} value={w.id}>{w.name} · {w.available} available</option>)}</select></Field>
        <div className="lab">Free beds</div>
        {rooms.map(r => <div key={r.id} className="row"><span className="tag" style={{ minWidth: 90 }}>Room {r.number}</span>
          {r.beds.map(b => <button type="button" key={b.id} aria-pressed={bed?.bedId === b.id} className={`slot${bed?.bedId === b.id ? ' on' : ''}`} style={{ minWidth: 90 }}
            onClick={() => setBed({ bedId: b.id, bed: b.number, room: r.number, wardId: beds.data.ward.id, ward: beds.data.ward.name })}>{b.number}<small>Available</small></button>)}</div>)}
        {beds.data && !rooms.length && <div className="al warn">No free beds in this ward. Choose another ward, or mark a cleaned bed as available.</div>}
        {wardNote && ward !== wardId && <div className="al info">{wardNote}</div>}
        {needReason && <Field label="Reason for transfer" req><textarea className="in" maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></Field>}
      </>}
      {(err || error) && <div className="al bad" role="alert">{err || error}</div>}
    </Modal>
  );
}
