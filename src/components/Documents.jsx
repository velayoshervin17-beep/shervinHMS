import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { request } from '../api';
import { API } from '../constant';
import { fullDate } from '../format';
import { EMPLOYEE_DOCUMENTS, PATIENT_DOCUMENTS } from '../options';
import { useChange, useRecord, withQuery } from '../queries';
import { useStore } from '../store';
import { FILE, MAX_FILES, fileKind, fileProblem, fileSize, openFile, uploadFiles } from '../uploads';
import { ActHead, Card, Confirm, Empty, Field, Icon, Loaded, Modal, RowMenu } from '../ui';
import FileDrop from './FileDrop';
import FilePreview from './FilePreview';
import FormModal from './FormModal';

// The documents of one patient or employee. owner is { patientId } or { employeeId }; who is the name and number shown in dialogs.
// admissions: the patient's admissions, newest first, so a file can be kept with one of them.
export default function Documents({ owner, who, admissions = [], canWrite }) {
  const { toast } = useStore(); const types = owner.patientId ? PATIENT_DOCUMENTS : EMPLOYEE_DOCUMENTS; const typeName = Object.fromEntries(types);
  const query = useRecord(['documents', owner], withQuery(API.DOCUMENTS.LIST, owner)); const all = query.data || [];
  const [type, setType] = useState(''); const [stay, setStay] = useState(''); const [add, setAdd] = useState(false); const [edit, setEdit] = useState(null); const [ask, setAsk] = useState(null); const [view, setView] = useState(null);
  const remove = useChange({ onSuccess: () => toast('Document deleted'), onError: e => toast('Document not deleted', e.message, 'bad') });
  const stays = [...new Map(all.filter(d => d.admissionId).map(d => [d.admissionId, d.admissionNo]))];
  const shown = all.filter(d => (!type || d.type === type) && (!stay || (stay === 'none' ? !d.admissionId : d.admissionId === Number(stay))));
  const link = (d, download) => request(API.DOCUMENTS.LINK(d.id), { method: 'POST', body: { ...owner, download } });
  const preview = d => setView({ d, opening: openFile(() => link(d, false), d.contentType) });
  const download = d => link(d, true).then(({ url }) => window.location.assign(url), e => toast('Not downloaded', e.message, 'bad'));
  const items = d => [['Preview', () => preview(d)], ['Download', () => download(d)], ...(canWrite ? [['Edit type', () => setEdit(d)], ['Delete', () => setAsk(d), true]] : [])];
  return (
    <Card title="Documents" pad={false} sub={`${query.data ? `${all.length} document${all.length === 1 ? '' : 's'}. ` : ''}Opening or downloading one is recorded in the audit log.`} actions={canWrite && <button className="btn p" onClick={() => setAdd(true)}><Icon n="upload" s />Upload documents</button>}>
      <Loaded query={query}>{() => (!all.length ? <Empty title="No documents yet" body={owner.patientId ? 'Lab results, imaging, consent forms and letters are kept here.' : 'Licenses, contracts and certificates are kept here.'} /> : <>
        <div className="flt"><select className="in" aria-label="Document type" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {owner.patientId && <select className="in" aria-label="Admission" value={stay} onChange={e => setStay(e.target.value)}><option value="">All admissions</option>{stays.map(([id, no]) => <option key={id} value={id}>{no}</option>)}<option value="none">No admission</option></select>}</div>
        {shown.length ? <div className="tw"><table className="tbl"><thead><tr><th>File</th><th>Type</th>{owner.patientId && <th>Admission</th>}<th>Added</th><ActHead /></tr></thead><tbody>
          {shown.map(d => <tr key={d.id}><td><div className="row" style={{ flexWrap: 'nowrap' }}><span className="ic n"><Icon n={d.contentType === 'application/pdf' ? 'doc' : 'image'} s /></span><div style={{ minWidth: 0 }}><button type="button" className="nm wrapany lk" onClick={() => preview(d)}>{d.fileName}</button><div className="sub sm">{fileKind(d.contentType)} · {fileSize(d.size)}</div></div></div></td>
            <td>{typeName[d.type]}</td>{owner.patientId && <td>{d.admissionNo || 'None'}</td>}<td>{fullDate(d.addedAt)}<div className="sub sm">{d.addedBy}</div></td><td className="act"><RowMenu label={`Actions for ${d.fileName}`} items={items(d)} /></td></tr>)}
        </tbody></table></div> : <Empty icon="search" title="No documents match" body="Try another type or admission." />}</>)}</Loaded>
      {add && <UploadDialog owner={owner} who={who} types={types} admissions={admissions} onClose={() => setAdd(false)} />}
      {view && <FilePreview title={view.d.fileName} sub={[fileKind(view.d.contentType), fileSize(view.d.size), `Added ${fullDate(view.d.addedAt)}`].join(' · ')} opening={view.opening} onDownload={() => download(view.d)} onClose={() => setView(null)} />}
      {edit && <FormModal title="Edit type" sub={edit.fileName} done="Type saved" initial={{ type: edit.type }} fields={[{ k: 'type', label: 'Type', req: true, options: types }]} onClose={() => setEdit(null)} toRequest={v => ({ path: API.DOCUMENTS.DETAIL(edit.id), method: 'PATCH', body: { ...owner, type: v.type } })} />}
      {ask && <Confirm title="Delete this document?" body={`${ask.fileName} is no longer shown to anyone.`} confirmLabel="Delete" danger onCancel={() => setAsk(null)} onConfirm={() => { remove.mutate({ path: withQuery(API.DOCUMENTS.DETAIL(ask.id), owner), method: 'DELETE' }); setAsk(null); }} />}
    </Card>
  );
}

// Choose files and their types, send them, then see which were saved. One upload is one entry in the audit log.
function UploadDialog({ owner, who, types, admissions, onClose }) {
  const client = useQueryClient(); const current = admissions.find(a => a.status === 'ADMITTED'); const typeName = Object.fromEntries(types);
  const [rows, setRows] = useState([]); const [stay, setStay] = useState(current?.id ?? ''); const [step, setStep] = useState('choose'); const [error, setError] = useState('');
  const change = (key, x) => setRows(all => all.map(r => (r.key === key ? { ...r, ...x } : r)));
  const good = rows.filter(r => !r.problem); const full = rows.length >= MAX_FILES;
  const choose = files => {
    const room = MAX_FILES - rows.length; setError(files.length > room ? `Only the first ${MAX_FILES} files were added. Upload the others after this.` : '');
    setRows([...rows, ...files.slice(0, room).map(file => ({ key: crypto.randomUUID?.() ?? String(Math.random()), file, type: '', problem: fileProblem(file, FILE), part: 0 }))]);
  };
  const send = async list => {
    list.forEach(r => change(r.key, { state: 'sending', part: 0, reason: null }));
    try {
      const results = await uploadFiles({ owner, admissionId: stay ? Number(stay) : null, files: list, onProgress: (i, part) => change(list[i].key, { part }) });
      results.forEach((x, i) => change(list[i].key, x.saved ? { state: 'saved', part: 1 } : { state: 'failed', reason: x.problem }));
    } catch (e) { list.forEach(r => change(r.key, { state: 'failed', reason: e.message })); }
    client.invalidateQueries();
  };
  const start = async () => {
    if (good.some(r => !r.type)) { setError('Choose a type for every file.'); return; }
    setError(''); setRows(good); setStep('send'); await send(good);
  };
  const sending = rows.some(r => r.state === 'sending'); const saved = rows.filter(r => r.state === 'saved').length; const failed = rows.some(r => r.state === 'failed');
  if (step === 'send') return (
    <Modal title={sending ? 'Uploading…' : `${saved} of ${rows.length} file${rows.length === 1 ? '' : 's'} saved`} sub={who} onClose={sending ? () => {} : onClose} footer={<button className="btn p" disabled={sending} onClick={onClose}>Done</button>}>
      <div aria-live="polite">{rows.map(r => <div key={r.key} className="up two"><span className={`ic ${r.state === 'saved' ? 'g' : r.state === 'failed' ? 'r' : 'n'}`}><Icon n={r.state === 'saved' ? 'check' : r.state === 'failed' ? 'alert' : 'doc'} s /></span>
        <div className="n"><div className="nm">{r.file.name}</div>{r.state === 'failed' ? <div className="em">{r.reason}</div> : <div className="sub sm">{typeName[r.type]}</div>}
          <div className={`bar${r.state === 'failed' ? ' bad' : ''}`} role="progressbar" aria-label={`Upload of ${r.file.name}`} aria-valuenow={Math.round(r.part * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${r.part * 100}%` }} /></div></div>
        {r.state === 'saved' ? <span className="bd completed">Saved</span> : r.state === 'failed' ? <button className="btn sm" onClick={() => send([r])}>Try again</button> : <span className="sub sm num">{Math.round(r.part * 100)}%</span>}</div>)}</div>
      {failed && <div className="al info">Trying again counts as a new upload, with its own audit log entry.</div>}
    </Modal>
  );
  return (
    <Modal title="Upload documents" sub={who} size="lg" onClose={onClose} footer={<><span className="sub sm" style={{ marginRight: 'auto', alignSelf: 'center' }}>Saved as one audit log entry</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn p" disabled={!good.length} onClick={start}>{good.length ? `Upload ${good.length} file${good.length === 1 ? '' : 's'}` : 'Upload'}</button></>}>
      <FileDrop title="Drop files here" text={`Up to ${MAX_FILES} files. ${FILE.text}.`} button="Choose files" rule={FILE} multiple disabled={full} onFiles={choose} />
      {admissions.length > 0 && <div style={{ maxWidth: 320 }}><Field label={<>Admission <span className="opt">(optional)</span></>}><select className="in" value={stay} onChange={e => setStay(e.target.value)}>{admissions.map(a => <option key={a.id} value={a.id}>{a.admissionNo}{a.status === 'ADMITTED' ? ', current' : ''}</option>)}<option value="">None</option></select></Field></div>}
      {rows.length > 0 && <div>{rows.map(r => <div key={r.key} className="up"><span className={`ic ${r.problem ? 'r' : 'n'}`}><Icon n={r.problem ? 'alert' : 'doc'} s /></span>
        <div className="n"><div className="nm">{r.file.name}</div>{r.problem ? <div className="em">{r.problem}</div> : <div className="sub sm">{fileKind(r.file.type)} · {fileSize(r.file.size)}</div>}</div>
        {r.problem ? <span /> : <select className="in" aria-label={`Type of ${r.file.name}`} value={r.type} onChange={e => change(r.key, { type: e.target.value })}><option value="">Choose type</option>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        <button type="button" className="ib sm" aria-label={`Remove ${r.file.name}`} onClick={() => setRows(rows.filter(x => x.key !== r.key))}><Icon n="x" s /></button></div>)}</div>}
      {error && <div className="al bad" role="alert">{error}</div>}
    </Modal>
  );
}
