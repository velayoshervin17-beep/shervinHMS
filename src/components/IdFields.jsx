import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { request } from '../api';
import { API } from '../constant';
import { fullDate } from '../format';
import { useDebounced, useRecord } from '../queries';
import { PICTURE, fileProblem, fileSize, useObjectUrl } from '../uploads';
import { Field } from '../ui';
import FileDrop from './FileDrop';

// The backend holds the list of ID types and their number rules.
export const useIdTypes = enabled => useRecord(['patient-id-types'], API.PATIENT_IDS.TYPES, enabled, { staleTime: Infinity });

const clean = number => (number || '').replace(/[\s\p{Pd}]/gu, '').toUpperCase();
const isValid = (type, number) => new RegExp(`^(?:${type.pattern})$`).test(clean(number));

// What is wrong with the number, or null.
export function numberProblem(type, number) {
  if (!type || isValid(type, number)) return null;
  if (!clean(number)) return 'Enter the ID number';
  if (type.code === 'NATIONAL_ID' && /^\d{12}$/.test(clean(number))) return 'This looks like the 12-digit PhilSys Number. Enter the 16-digit card number.';
  return `${type.label} has ${type.rule}`;
}

export const ClassTag = ({ primary }) => <span className={`tag${primary ? ' prim' : ''}`}>{primary ? 'Primary' : 'Secondary'}</span>;

// Type, number, picture and consent of one ID. v: { type, number, file, documentId, agreed }.
// saved is the ID being edited: its number may stay empty to keep it.
export default function IdFields({ value: v, onChange, errors, patientId, saved, optional }) {
  const types = useIdTypes(true); const type = types.data?.find(t => t.code === v.type); const [left, setLeft] = useState(false); const [bad, setBad] = useState('');
  const set = x => onChange({ ...v, ...x }); const number = clean(v.number); const valid = Boolean(type) && isValid(type, number);
  const settled = useDebounced(valid ? number : ''); const keeps = saved && saved.type === v.type;
  const same = useQuery({ queryKey: ['same-id', v.type, settled, patientId ?? null], enabled: valid && settled === number, gcTime: 0, queryFn: () => request(API.PATIENT_IDS.SAME, { method: 'POST', body: { type: v.type, number: settled, patientId } }) });
  const live = number && (left || number.length > (type?.maxLength ?? 30)) ? numberProblem(type, number) : null;
  const group = primary => types.data.filter(t => t.primary === primary).map(t => <option key={t.code} value={t.code}>{t.label}</option>);
  const choose = ([file]) => { const problem = fileProblem(file, PICTURE); setBad(problem || ''); if (!problem) set({ file }); };
  if (!types.data) return types.error ? <div className="al bad" role="alert">The list of ID types did not load. {types.error.message}</div> : <div className="loading">Loading ID types…</div>;
  return (
    <>
      <div className="fg c2">
        <div className="col" style={{ gap: 6 }}><Field label="ID type" req={!optional} error={errors.type}><select className="in" value={v.type} onChange={e => set({ type: e.target.value })}>
          <option value="">Choose type</option><optgroup label="Primary">{group(true)}</optgroup><optgroup label="Secondary">{group(false)}</optgroup></select></Field>{type && <span><ClassTag primary={type.primary} /></span>}</div>
        <Field label={<>ID number{type && number && <span className="hint num"> · {number.length} of {type.maxLength}</span>}</>} req={!optional && !keeps} error={errors.number || live} hint={[keeps && `Leave empty to keep ${saved.maskedNumber}.`, type?.hint].filter(Boolean).join(' ')}>
          <input className="in num" autoComplete="off" maxLength={60} value={v.number} placeholder={keeps ? saved.maskedNumber : undefined} onBlur={() => setLeft(true)} onChange={e => set({ number: e.target.value })} /></Field>
      </div>
      {valid && same.data?.length > 0 && <div className="al warn" role="status"><div><b>Another patient has this ID number.</b>{same.data.map(p => <div key={p.patientId}>{p.fullName}, {p.patientNo}, born {fullDate(p.dateOfBirth)}. <Link to={`/patients/${p.patientId}`} target="_blank" className="under">Open {p.patientNo}</Link></div>)}This may be the same person registered twice. You can still save.</div></div>}
      <div className="f"><span className="lab">Picture of the front <span className="opt">(optional)</span></span>
        {v.file || v.documentId ? <div className="row" style={{ flexWrap: 'nowrap' }}><Picture file={v.file} /><div style={{ minWidth: 0 }}><div className="nm wrapany">{v.file ? v.file.name : 'Picture saved'}</div>{v.file && <div className="sub sm">{fileSize(v.file.size)}</div>}
          <button type="button" className="btn sm" style={{ marginTop: 6 }} onClick={() => set({ file: null, documentId: null, agreed: false })}>Remove picture</button></div></div>
          : <FileDrop title="Drop a picture here" text={PICTURE.text} button="Choose picture" rule={PICTURE} onFiles={choose} />}
        {bad && <span className="em">{bad}</span>}</div>
      {v.file && <div className={`f${errors.agreed ? ' err' : ''}`}><label className="agree"><input type="checkbox" checked={v.agreed} onChange={e => set({ agreed: e.target.checked })} /><span>The patient agreed to the hospital keeping a picture of this ID.<span className="hint" style={{ display: 'block' }}>Saved with today’s date and your name.</span></span></label>{errors.agreed && <span className="em">{errors.agreed}</span>}</div>}
    </>
  );
}

// The chosen picture, or a drawing of a card for one that is already saved. Opening a saved picture is logged, so it is not shown here.
function Picture({ file }) {
  const src = useObjectUrl(file);
  return <div className="idpic">{src ? <img src={src} alt="" /> : <IdDrawing />}</div>;
}

export const IdDrawing = () => <svg viewBox="0 0 104 66" aria-hidden="true"><rect width="104" height="66" fill="#F1F5F9" /><rect width="104" height="13" fill="#172B4D" opacity=".14" /><circle cx="24" cy="34" r="7" fill="#94A3B8" /><path d="M12 54a12 11 0 0124 0z" fill="#94A3B8" /><path d="M46 28h44M46 37h34M46 46h40" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" /></svg>;

export const NO_ID = { type: '', number: '', file: null, documentId: null, agreed: false };

// Errors by field. saved: see above.
export function idErrors(v, types, saved) {
  const e = {}; const type = types?.find(t => t.code === v.type);
  if (!type) e.type = 'Choose the ID type';
  else if (clean(v.number) || saved?.type !== v.type) { const problem = numberProblem(type, v.number); if (problem) e.number = problem; }
  if (v.file && !v.agreed) e.agreed = 'The patient must agree before the picture is kept. Or remove the picture.';
  return e;
}
