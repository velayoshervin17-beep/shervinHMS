import { useId, useState } from 'react';
import { useChange } from '../queries';
import { useStore } from '../store';
import { Field, Modal } from '../ui';

const isBlank = v => v == null || (typeof v === 'string' && !v.trim());

// A form in a dialog. Each field: { k, label, req, type, options, full, hint, ...input attributes }.
// type is text unless given: date, time, datetime-local, number, area or check. options makes it a list.
// done is the message once it is saved. Leave it out when onSaved shows its own.
// check(values) returns errors by field. toRequest(values) returns { path, method, body }. Empty boxes are sent as null.
export default function FormModal({ title, sub, note, fields, initial = {}, saveLabel = 'Save', closeLabel = 'Cancel', danger, done, check, toRequest, onClose, onSaved }) {
  const form = useId(); const { toast } = useStore(); const [v, setV] = useState(initial); const [err, setErr] = useState({});
  const save = useChange({ onSuccess: x => { if (done) toast(done); onSaved?.(x); onClose(); }, onError: e => setErr({ form: e.message }) });
  const submit = ev => {
    ev.preventDefault();
    const e = { ...Object.fromEntries(fields.filter(f => f.req && isBlank(v[f.k])).map(f => [f.k, 'Required'])), ...check?.(v) };
    setErr(e); if (Object.keys(e).length) return;
    save.mutate(toRequest(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, isBlank(x) ? null : x]))));
  };
  const input = ({ k, type = 'text', options, attrs }) => {
    const p = { ...attrs, className: 'in', value: v[k] ?? '', onChange: e => setV({ ...v, [k]: e.target.value }) };
    if (options) return <select {...p}>{isBlank(initial[k]) && <option value="">Select…</option>}{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>;
    return type === 'area' ? <textarea maxLength={4000} {...p} /> : <input type={type} {...(type === 'number' ? { step: 'any' } : {})} {...p} />;
  };
  return (
    <Modal title={title} sub={sub} size="lg" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>{closeLabel}</button><button className={`btn ${danger ? 'dd' : 'p'}`} form={form} disabled={save.isPending}>{saveLabel}</button></>}>
      <form id={form} className="fg c2" onSubmit={submit}>
        {fields.map(({ k, label, req, type, options, full, hint, ...attrs }) => (type === 'check'
          ? <label key={k} className="radio full"><input type="checkbox" checked={Boolean(v[k])} onChange={e => setV({ ...v, [k]: e.target.checked })} />{label}</label>
          : <Field key={k} label={label} req={req} error={err[k]} full={full} hint={hint}>{input({ k, type, options, attrs })}</Field>))}
      </form>
      {note?.(v)}
      {err.form && <div className="al bad" role="alert">{err.form}</div>}
    </Modal>
  );
}
