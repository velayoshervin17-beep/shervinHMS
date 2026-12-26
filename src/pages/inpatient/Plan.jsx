import { useState } from 'react';
import { Can } from '../../auth';
import { API } from '../../constant';
import { PLAN_CATEGORIES, PLAN_STATUS, TASK_FREQUENCY, withSaved } from '../../options';
import { fullDate, readable, todayInput } from '../../format';
import { useChange, useSigningDoctor, useStayRecord } from '../../queries';
import { useStore } from '../../store';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Badge, Card, Empty, Icon, Loaded, Modal, ActHead, RowMenu } from '../../ui';

const PLAN = [
  { k: 'diagnosis', label: 'Diagnosis', type: 'area', req: true, full: true }, { k: 'goals', label: 'Treatment goals', type: 'area', full: true }, { k: 'instructions', label: 'Treatment instructions', type: 'area', full: true },
  { k: 'expectedDuration', label: 'Expected duration', maxLength: 100 }, { k: 'reviewDate', label: 'Review date', type: 'date' }, { k: 'changeNote', label: 'What changed', type: 'area', full: true, maxLength: 500 }, { k: 'status', label: 'Plan status', options: PLAN_STATUS },
];
const itemFields = item => [
  { k: 'category', label: 'Category', req: true, options: PLAN_CATEGORIES, hint: item.id ? undefined : 'Monitoring, nursing care and activity orders become nursing tasks' }, { k: 'description', label: 'Description', req: true, maxLength: 500 }, { k: 'instructions', label: 'Instructions', type: 'area', full: true },
  { k: 'frequency', label: 'Frequency', options: withSaved(TASK_FREQUENCY, item.frequency) }, { k: 'responsible', label: 'Responsible', maxLength: 150 }, { k: 'startDate', label: 'Start date', type: 'date', req: true }, { k: 'startTime', label: 'First due time', type: 'time', hint: 'Used for nursing tasks' }, { k: 'endDate', label: 'End date', type: 'date' }, { k: 'status', label: 'Status', options: PLAN_STATUS },
];

export default function TreatmentPlan({ a, admitted }) {
  const plans = useStayRecord(a.id, 'treatment-plans', API.ADMISSIONS.TREATMENT_PLANS); const [open, setOpen] = useState(null); const doctor = useSigningDoctor(a, 'Responsible physician');
  const close = () => setOpen(null); const plan = plans.data?.[0]; const edit = action => admitted && action;
  return (
    <>
      <Loaded query={plans}>{() => (!plan
        ? <Card><Empty icon="clip" title="No treatment plan yet" body="The physician writes the plan for this admission." action={edit(<Can module="TREATMENT_PLANS" action="WRITE"><button className="btn p" onClick={() => setOpen({ plan: { diagnosis: a.provisionalDiagnosis || '', status: 'ACTIVE' } })}>Create plan</button></Can>)} /></Card>
        : <><Card title={`Treatment plan · version ${plan.version}`} sub={`${plan.doctorName} · ${fullDateTime(plan.createdAt)}`} actions={<><Badge s={readable(plan.status)} /><button className="btn sm" onClick={() => setOpen({ history: true })}>History ({plans.data.length})</button>{edit(<Can module="TREATMENT_PLANS" action="WRITE"><button className="btn sm p" onClick={() => setOpen({ plan: { ...plan, changeNote: '' } })}>Update plan</button></Can>)}</>}>
          <dl className="kv">{[['Diagnosis', plan.diagnosis], ['Treatment goals', plan.goals], ['Instructions', plan.instructions], ['Expected duration', plan.expectedDuration], ['Review date', fullDate(plan.reviewDate)], ['Last change', plan.changeNote]].map(([k, x]) => <div key={k}><dt>{k}</dt><dd className="pre">{x || '—'}</dd></div>)}</dl></Card>
          <Items a={a} edit={edit} onOpen={item => setOpen({ item })} /></>)}</Loaded>
      {open?.plan && <FormModal title={plan ? 'Update treatment plan' : 'Create treatment plan'} sub="Saving adds a new version. Earlier versions stay in the history." fields={[...PLAN, ...doctor.fields]} initial={{ ...open.plan, ...doctor.initial }} saveLabel="Save plan" done="Treatment plan saved" toRequest={body => ({ path: API.ADMISSIONS.TREATMENT_PLANS(a.id), body })} onClose={close} />}
      {open?.item && <FormModal title={open.item.id ? 'Edit order or activity' : 'Add order or activity'} fields={itemFields(open.item)} initial={open.item} done="Plan item saved" check={v => v.endDate && v.endDate < v.startDate && { endDate: 'Cannot be before the start date' }}
        toRequest={body => (open.item.id ? { path: API.TREATMENT_PLAN_ITEMS.DETAIL(open.item.id), method: 'PUT', body } : { path: API.ADMISSIONS.TREATMENT_PLAN_ITEMS(a.id), body })} onClose={close} />}
      {open?.history && <Modal title="Treatment plan history" size="lg" onClose={close}><div className="tw"><table className="tbl"><thead><tr><th>Version</th><th>Saved</th><th>Physician</th><th>Diagnosis</th><th>What changed</th><th>Status</th></tr></thead><tbody>{plans.data.map(t => <tr key={t.id}><td className="ref">{t.version}</td><td>{fullDateTime(t.createdAt)}</td><td>{t.doctorName}</td><td className="wrap-t">{t.diagnosis}</td><td className="wrap-t">{t.changeNote || '—'}</td><td><Badge s={readable(t.status)} /></td></tr>)}</tbody></table></div></Modal>}
    </>
  );
}

const TASKABLE = i => !i.nursingTask && i.category !== 'MEDICATION' && ['ACTIVE', 'ON_HOLD'].includes(i.status);

function Items({ a, edit, onOpen }) {
  const { toast } = useStore(); const add = useChange({ onSuccess: i => toast('Added to nursing tasks', i.description), onError: e => toast('Not added', e.message, 'bad') });
  const items = useStayRecord(a.id, 'treatment-plan-items', API.ADMISSIONS.TREATMENT_PLAN_ITEMS);
  return (
    <Card title="Orders & activities" sub="Kept when the plan gets a new version" pad={false} actions={edit(<Can module="TREATMENT_PLANS" action="WRITE"><button className="btn sm" onClick={() => onOpen({ category: '', startDate: todayInput(), status: 'ACTIVE' })}><Icon n="plus" s />Add</button></Can>)}>
      <Loaded query={items}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Category</th><th>Description</th><th>Frequency</th><th>Dates</th><th>Responsible</th><th>Status</th><ActHead /></tr></thead><tbody>
        {rows.map(i => <tr key={i.id}><td><span className="tag">{readable(i.category)}</span></td><td className="wrap-t"><b>{i.description}</b>{i.instructions && <div className="sub sm">{i.instructions}</div>}{i.nursingTask && <div><span className="tag">Nursing task</span></div>}</td><td>{i.frequency || '—'}</td><td>{fullDate(i.startDate)}{i.endDate && ` to ${fullDate(i.endDate)}`}</td><td>{i.responsible || '—'}</td><td><Badge s={readable(i.status)} /></td>
          <td className="act">{edit(<Can module="TREATMENT_PLANS" action="WRITE"><RowMenu label={`Actions for ${i.description}`} items={[['Edit', () => onOpen(i)], ...(TASKABLE(i) ? [['Add to nursing tasks', () => add.mutate({ path: API.TREATMENT_PLAN_ITEMS.NURSING_TASK(i.id) })]] : [])]} /></Can>)}</td></tr>)}
      </tbody></table></div> : <Empty icon="clip" title="No orders or activities yet" />)}</Loaded>
    </Card>
  );
}
