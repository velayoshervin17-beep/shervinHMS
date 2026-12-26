import { useState } from 'react';
import { Can, useAuth } from '../../auth';
import { API } from '../../constant';
import { DOSE_OUTCOMES, DOSE_UNITS, MEDICATION_ROUTES } from '../../options';
import { clock, fullDate, nowInput, parseTime, readable, todayInput } from '../../format';
import { useChange, useSigningDoctor, useStayRecord } from '../../queries';
import { useStore } from '../../store';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Badge, Card, Confirm, Empty, Icon, Loaded, Seg, ActHead, RowMenu } from '../../ui';

const RECORDED = { GIVEN: 'given', HELD: 'held', REFUSED: 'ref', NOT_GIVEN: 'na', DELAYED: 'due' };
const WAITING = { UPCOMING: 'up', DUE: 'due', OVERDUE: 'over', ON_HOLD: 'held' };
const LEGEND = [['given', 'Given'], ['due', 'Due'], ['over', 'Overdue'], ['up', 'Upcoming'], ['held', 'Held / on hold'], ['ref', 'Refused']];
const VIEWS = [['Orders', 'MEDICATION_ORDERS'], ['MAR', 'MEDICATION_ADMINISTRATION'], ['Administration history', 'MEDICATION_ADMINISTRATION']];
const dose = o => `${o.medicationName} ${o.dose} ${o.unit}`;

export default function Medications(props) {
  const { can } = useAuth(); const views = VIEWS.filter(([, m]) => can(m)).map(([name]) => name);
  const [view, setView] = useState(can('MEDICATION_ADMINISTRATION', 'WRITE') && !can('MEDICATION_ORDERS', 'WRITE') ? 'MAR' : views[0]);
  return <>
    <div><Seg items={views} value={view} onChange={setView} /></div>
    {view === 'Orders' && <Orders {...props} />}{view === 'MAR' && <Mar {...props} />}{view === 'Administration history' && <History {...props} />}
  </>;
}

const ORDER = [
  { k: 'medicationName', label: 'Medication name', req: true, maxLength: 150 }, { k: 'route', label: 'Route', req: true, options: MEDICATION_ROUTES },
  { k: 'dose', label: 'Dosage', req: true, maxLength: 50 }, { k: 'unit', label: 'Dose unit', req: true, options: DOSE_UNITS },
  { k: 'frequency', label: 'Frequency', req: true, maxLength: 100, placeholder: 'e.g. Every 6 hours' }, { k: 'times', label: 'Administration times', hint: 'Separated by commas, e.g. 6:00 AM, 6:00 PM. An order without times is not in the MAR.' },
  { k: 'startDate', label: 'Start date', type: 'date', req: true }, { k: 'endDate', label: 'End date', type: 'date' }, { k: 'instructions', label: 'Special instructions', type: 'area', full: true },
];
const splitTimes = text => (text || '').split(',').map(t => t.trim()).filter(Boolean);
const checkOrder = v => ({
  ...(splitTimes(v.times).some(t => !parseTime(t)) && { times: 'Write each time with AM or PM, like 6:00 AM' }),
  ...(v.endDate && v.endDate < v.startDate && { endDate: 'Cannot be before the start date' }),
});

function Orders({ a, admitted }) {
  const { toast } = useStore(); const orders = useStayRecord(a.id, 'medication-orders', API.ADMISSIONS.MEDICATION_ORDERS); const doctor = useSigningDoctor(a, 'Prescribing physician');
  const [edit, setEdit] = useState(null); const [stop, setStop] = useState(null);
  const change = useChange({ onSuccess: o => toast(`Order ${{ ACTIVE: 'resumed', ON_HOLD: 'put on hold', DISCONTINUED: 'discontinued' }[o.status]}`, dose(o)), onError: e => toast('Not changed', e.message, 'bad') });
  const setStatus = (o, status) => change.mutate({ path: API.MEDICATION_ORDERS.STATUS(o.id), method: 'PATCH', body: { status } });
  return (
    <>
      <Card title="Medication orders" sub="Prescribed by the physician" pad={false} actions={admitted && <Can module="MEDICATION_ORDERS" action="WRITE"><button className="btn p sm" onClick={() => setEdit({ startDate: todayInput(), ...doctor.initial })}><Icon n="plus" s />Add medication order</button></Can>}>
        <Loaded query={orders}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Medication</th><th>Route</th><th>Frequency</th><th>Times</th><th>Dates</th><th>Prescribed by</th><th>Status</th><ActHead /></tr></thead><tbody>
          {rows.map(o => <tr key={o.id}><td className="wrap-t"><b>{dose(o)}</b>{o.instructions && <div className="sub sm">{o.instructions}</div>}</td><td>{o.route}</td><td>{o.frequency}</td><td>{o.times.map(clock).join(', ') || '—'}</td><td>{fullDate(o.startDate)}{o.endDate && ` to ${fullDate(o.endDate)}`}</td><td>{o.prescribingDoctor}</td><td><Badge s={readable(o.status)} /></td>
            <td className="act">{admitted && o.status !== 'DISCONTINUED' && <Can module="MEDICATION_ORDERS" action="WRITE"><RowMenu label={`Actions for ${dose(o)}`} items={[
              ['Edit', () => setEdit({ ...o, times: o.times.map(clock).join(', '), ...(doctor.initial.doctorProfileId && { doctorProfileId: o.prescribingDoctorId }) })],
              [o.status === 'ON_HOLD' ? 'Resume' : 'Hold', () => change.isPending || setStatus(o, o.status === 'ON_HOLD' ? 'ACTIVE' : 'ON_HOLD')],
              ['Discontinue', () => setStop(o), true]]} /></Can>}</td></tr>)}
        </tbody></table></div> : <Empty icon="pill" title="No medication orders" />)}</Loaded>
      </Card>
      {edit && <FormModal title={edit.id ? 'Edit medication order' : 'Add medication order'} sub="Entered by the prescribing physician. The system does not suggest or check doses." fields={[...ORDER.map(f => (f.options && edit[f.k] && !f.options.some(([x]) => x === edit[f.k]) ? { ...f, options: [[edit[f.k], edit[f.k]], ...f.options] } : f)), ...doctor.fields]} initial={edit} saveLabel="Save order" done="Medication order saved" check={checkOrder}
        toRequest={v => { const body = { ...v, times: splitTimes(v.times).map(parseTime) }; return edit.id ? { path: API.MEDICATION_ORDERS.DETAIL(edit.id), method: 'PUT', body } : { path: API.ADMISSIONS.MEDICATION_ORDERS(a.id), body }; }} onClose={() => setEdit(null)} />}
      {stop && <Confirm title={`Discontinue ${stop.medicationName}?`} danger confirmLabel="Discontinue" body="Its remaining doses leave the MAR. The order and its administration history are kept. This cannot be reversed; a new order would be needed." onCancel={() => setStop(null)} onConfirm={() => { setStatus(stop, 'DISCONTINUED'); setStop(null); }} />}
    </>
  );
}

function Mar({ a, admitted }) {
  const { can } = useAuth(); const [date, setDate] = useState(todayInput()); const [rec, setRec] = useState(null); const canRecord = admitted && can('MEDICATION_ADMINISTRATION', 'WRITE');
  const mar = useStayRecord(a.id, `mar-${date}`, id => `${API.ADMISSIONS.MAR(id)}?date=${date}`, true, { refetchInterval: 60000 }); // doses become due as time passes
  const cell = ({ order: o }, d) => {
    const done = d.administration; const open = canRecord && !done && o.status === 'ACTIVE' && date <= todayInput();
    const body = <>{readable(done ? done.status : d.state)}{done ? <small>{clock(done.administeredAt.slice(11))} · {done.administeredBy}</small> : open && <small>Record</small>}</>;
    const cls = `dose ${done ? RECORDED[done.status] : WAITING[d.state]}`;
    return open ? <button className={cls} aria-label={`Record ${o.medicationName} at ${clock(d.scheduledTime)}, ${readable(d.state)}`} onClick={() => setRec({ o, d })}>{body}</button> : <div className={cls} style={{ cursor: 'default' }}>{body}</div>;
  };
  return (
    <>
      <Card title="Medication administration record" pad={false} actions={<input type="date" className="in" style={{ width: 'auto' }} aria-label="Date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />}>
        <div className="flt legend">{LEGEND.map(([c, l]) => <span key={c}><i className={`sw dose ${c}`} style={{ minWidth: 0, padding: 0 }} />{l}</span>)}</div>
        <Loaded query={mar}>{({ orders }) => {
          const times = [...new Set(orders.flatMap(x => x.doses.map(d => d.scheduledTime)))].sort();
          return orders.length ? <div className="tw"><table className="mar"><thead><tr><th>Medication</th>{times.map(t => <th key={t}>{clock(t)}</th>)}</tr></thead><tbody>
            {orders.map(x => <tr key={x.order.id}><td><b>{dose(x.order)}</b><div className="sub sm">{x.order.route} · {x.order.frequency}</div>{x.order.instructions && <div className="sub sm">{x.order.instructions}</div>}</td>
              {times.map(t => { const d = x.doses.find(y => y.scheduledTime === t); return <td key={t}>{d ? cell(x, d) : <span className="sub">—</span>}</td>; })}</tr>)}
          </tbody></table></div> : <Empty icon="pill" title="No scheduled medications on this date" />;
        }}</Loaded>
      </Card>
      {rec && <FormModal title="Record medication administration" sub={`${dose(rec.o)} · ${rec.o.route} · scheduled ${fullDate(date)}, ${clock(rec.d.scheduledTime)}`} saveLabel="Save record" done="Dose recorded" initial={{ status: '', administeredAt: nowInput() }}
        fields={[{ k: 'status', label: 'Outcome', req: true, options: DOSE_OUTCOMES }, { k: 'administeredAt', label: 'Actual time', type: 'datetime-local', req: true, max: nowInput() }, { k: 'notes', label: 'Notes', type: 'area', full: true, hint: 'Give the reason when the dose was not given.' }]}
        check={v => v.status && v.status !== 'GIVEN' && !v.notes?.trim() && { notes: 'Give the reason the dose was not given' }}
        note={() => <div className="hint">Saved under your name. A recorded dose cannot be changed.</div>}
        toRequest={v => ({ path: API.MEDICATION_ORDERS.ADMINISTRATIONS(rec.o.id), body: { ...v, doseDate: date, scheduledTime: rec.d.scheduledTime } })} onClose={() => setRec(null)} />}
    </>
  );
}

function History({ a }) {
  const query = useStayRecord(a.id, 'medication-administrations', API.ADMISSIONS.MEDICATION_ADMINISTRATIONS);
  return <Card title="Administration history" pad={false}><Loaded query={query}>{rows => (rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>Medication</th><th>Scheduled</th><th>Outcome</th><th>Actual time</th><th>Recorded by</th><th>Notes</th></tr></thead><tbody>
    {rows.map(x => <tr key={x.id}><td className="nm">{x.medication}</td><td>{fullDate(x.doseDate)}, {clock(x.scheduledTime)}</td><td><Badge s={readable(x.status)} /></td><td>{fullDateTime(x.administeredAt)}</td><td>{x.administeredBy}</td><td className="wrap-t">{x.notes || '—'}</td></tr>)}
  </tbody></table></div> : <Empty icon="pill" title="No doses recorded yet" />)}</Loaded></Card>;
}
