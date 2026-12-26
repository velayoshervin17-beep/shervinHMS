import { Field } from '../ui';

const FIELDS = [['firstName', 'First name', 100, true], ['lastName', 'Last name', 100, true], ['middleName', 'Middle name', 100], ['middleInitial', 'Middle initial', 10], ['suffix', 'Suffix', 30]];

// The name inputs used by every form that records a person.
export default function NameFields({ value, onChange, errors = {} }) {
  return FIELDS.map(([k, label, max, req]) => (
    <Field key={k} label={label} req={!!req} error={errors[k]}>
      <input className="in" maxLength={max} placeholder={k === 'suffix' ? 'Jr., Sr., III' : ''} value={value[k] || ''} onChange={e => onChange({ ...value, [k]: e.target.value })} />
    </Field>
  ));
}
