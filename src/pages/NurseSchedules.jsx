import { useState } from 'react';
import { API } from '../constant';
import { SHIFT_HOURS, SHIFTS } from '../options';
import { addDays, bedLabel, dateRange, fullDate, shiftName, shiftNow, shortDay, todayInput, weekStart } from '../format';
import { useNurseWeek, useRecord, useWardOptions } from '../queries';
import FormModal from '../components/FormModal';
import { ChooseCover, LeaveForm } from '../components/StaffLeaveForms';
import { ActHead, Card, Empty, Icon, Loaded, PageHead, RowMenu } from '../ui';

const DAYS = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday' };
const WITH_HOURS = SHIFTS.map(([k, l]) => [k, `${l}, ${SHIFT_HOURS[k]}`]); const OFF = 'OFF'; const WEEKLY = 'WEEKLY'; const NONE = 'none';

function ScheduleForm({ nurse, nurses, wards, wardId, onClose }) {
  const s = nurse?.schedule;
  return <FormModal title={s ? 'Edit weekly schedule' : 'Add weekly schedule'} sub={nurse?.name} saveLabel="Save schedule" done="Schedule saved" onClose={onClose}
    initial={{ nurse: nurse ? nurse.nurseProfileId : '', wardId: s?.wardId ?? wardId, startsOn: todayInput(), ...Object.fromEntries(Object.keys(DAYS).map(d => [d, s?.days[d] || OFF])) }}
    fields={[...(nurse ? [] : [{ k: 'nurse', label: 'Nurse', req: true, options: nurses.map(n => [n.nurseProfileId, n.name]) }]), { k: 'wardId', label: 'Ward', req: true, options: wards, hint: 'The nurse takes patients of this ward only.' }, { k: 'startsOn', label: 'Starts on', type: 'date', req: true, min: todayInput(), hint: s ? 'The current schedule stays in place until then.' : undefined },
      ...Object.entries(DAYS).map(([k, label]) => ({ k, label, options: [[OFF, 'Off'], ...WITH_HOURS] }))]}
    note={() => <div className="al info">This repeats every week until you change it. The nurse keeps the same patients on the days they work.</div>}
    check={v => (Object.keys(DAYS).some(d => v[d] !== OFF) ? {} : { form: 'Choose a shift for at least one day' })}
    toRequest={v => ({ path: API.NURSES.SCHEDULES(v.nurse), body: { wardId: Number(v.wardId), startsOn: v.startsOn, days: Object.fromEntries(Object.keys(DAYS).filter(d => v[d] !== OFF).map(d => [d, v[d]])) } })} />;
}

function DayForm({ nurse, wards, onClose }) {
  return <FormModal title="Change one day" sub={nurse.name} saveLabel="Save day" done="Day changed" onClose={onClose} initial={{ date: '', shift: '', wardId: nurse.schedule?.wardId ?? '' }}
    fields={[{ k: 'date', label: 'Date', type: 'date', req: true, min: shiftNow().date }, { k: 'shift', label: 'Shift', req: true, options: [...WITH_HOURS, [OFF, 'Off'], ...(nurse.schedule ? [[WEEKLY, 'Back to the weekly schedule']] : [])] }, { k: 'wardId', label: 'Ward', options: wards }]}
    note={() => <div className="al info">Only this day changes. Pick another ward to lend the nurse for the day: someone else then takes their own patients. For days away from work, use leave instead.</div>}
    check={v => (SHIFTS.some(([k]) => k === v.shift) && !v.wardId ? { wardId: 'Required' } : {})}
    toRequest={v => { const path = API.NURSES.DAY(nurse.nurseProfileId, v.date); return v.shift === WEEKLY ? { path, method: 'DELETE' } : { path, method: 'PUT', body: v.shift === OFF ? {} : { shift: v.shift, wardId: Number(v.wardId) } }; }} />;
}

function DayCell({ day, showWard }) {
  return (
    <td>{day.away ? <span className="sh L">On leave</span> : !day.scheduled ? <span className="sub">—</span> : day.shift ? <span className={`sh ${day.shift}`}>{shiftName(day.shift)}</span> : <span className="sub">Off</span>}
      {!day.away && day.shift && showWard && <small>{day.ward}</small>}{day.changed && !day.away && <small>Changed</small>}{day.covering > 0 && <small>Covers {day.covering}</small>}</td>
  );
}

// The weekly shifts of every nurse. They repeat until someone changes them.
export function NurseSchedules() {
  const now = shiftNow(); const [from, setFrom] = useState(weekStart(now.date)); const [ward, setWard] = useState(''); const [open, setOpen] = useState(null); const [cover, setCover] = useState(null); const close = () => setOpen(null);
  const query = useNurseWeek(from); const wards = useWardOptions(); const wardOptions = (wards.data || []).map(w => [w.id, w.name]);
  const inWard = n => (!ward ? true : ward === NONE ? !n.schedule : n.schedule?.wardId === Number(ward) || n.days.some(d => d.wardId === Number(ward)));
  return (
    <>
      <PageHead title="Nurse schedules" sub="Each nurse’s weekly shifts. They repeat every week until you change them."><button className="btn o" disabled={!query.data} onClick={() => setOpen({ kind: 'week' })}><Icon n="plus" s />Add weekly schedule</button></PageHead>
      <Card pad={false}>
        <div className="flt"><select className="in" aria-label="Ward" value={ward} onChange={e => setWard(e.target.value)}><option value="">All wards</option>{wardOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}<option value={NONE}>No schedule yet</option></select>
          <button className="btn sm" onClick={() => setFrom(addDays(from, -7))}>Previous week</button><b aria-live="polite">{dateRange(from, addDays(from, 6))}</b><button className="btn sm" onClick={() => setFrom(addDays(from, 7))}>Next week</button>
          {from !== weekStart(now.date) && <button className="btn g sm" onClick={() => setFrom(weekStart(now.date))}>This week</button>}</div>
        <Loaded query={query}>{({ nurses }) => { const list = nurses.filter(inWard); if (!list.length) return <Empty icon="nurse" title={ward === NONE ? 'Every nurse has a schedule' : 'No nurse is scheduled here'} />;
          const count = (i, shift) => list.filter(n => { const d = n.days[i]; return !d.away && d.shift === shift && (!ward || ward === NONE || d.wardId === Number(ward)); }).length;
          return <div className="tw"><table className="ros"><thead><tr><th>Nurse</th>{list[0].days.map(d => <th key={d.date} className={d.date === now.date ? 'td' : ''}>{shortDay(d.date).slice(0, 3)}<small>{shortDay(d.date).slice(5)}{d.date === now.date && ' · Today'}</small></th>)}<ActHead /></tr></thead>
            <tbody>{list.map(n => <tr key={n.nurseProfileId}><th scope="row">{n.name}<small>{n.schedule ? (n.schedule.startsOn > addDays(from, 6) ? `Starts ${fullDate(n.schedule.startsOn)}` : n.schedule.ward) : 'No schedule yet'}</small></th>{n.days.map(d => <DayCell key={d.date} day={d} showWard={n.schedule ? d.ward !== n.schedule.ward : true} />)}
              <td className="act"><RowMenu label={`Actions for ${n.name}`} items={[[n.schedule ? 'Edit weekly schedule' : 'Add weekly schedule', () => setOpen({ kind: 'week', n })], ['Change one day', () => setOpen({ kind: 'day', n })], ['Add leave', () => setOpen({ kind: 'leave', n })], ['Report absent today', () => setOpen({ kind: 'today', n })]]} /></td></tr>)}</tbody>
            {ward !== NONE && <tbody className="tot">{SHIFTS.map(([k, l]) => <tr key={k}><th scope="row">{l}<small>{SHIFT_HOURS[k]}</small></th>{list[0].days.map((d, i) => <td key={d.date}>{count(i, k) ? <><b>{count(i, k)}</b> {count(i, k) === 1 ? 'nurse' : 'nurses'}</> : d.date < now.date ? <span className="sub">—</span> : <b className="none">Nobody</b>}</td>)}<td /></tr>)}</tbody>}
          </table></div>; }}</Loaded>
      </Card>
      {open?.kind === 'week' && <ScheduleForm nurse={open.n} nurses={query.data.nurses.filter(n => !n.schedule)} wards={wardOptions} wardId={ward && ward !== NONE ? Number(ward) : ''} onClose={close} />}
      {open?.kind === 'day' && <DayForm nurse={open.n} wards={wardOptions} onClose={close} />}
      {['leave', 'today'].includes(open?.kind) && <LeaveForm nurse={open.n} today={open.kind === 'today'} onClose={close} onSaved={x => { if (x.status === 'ACTIVE' && x.withoutCover) setCover(x); }} />}
      {cover && <ChooseCover leave={cover} onClose={() => setCover(null)} />}
    </>
  );
}

// The next two weeks of the signed-in nurse.
export function MyShifts() {
  const query = useRecord(['nurse-schedules', 'mine'], API.NURSE_SCHEDULES.MINE); const now = shiftNow();
  const names = patients => (patients.length ? patients.map(p => <div key={p.admissionId}>{p.patient} <span className="sub sm">{bedLabel(p.location)}{p.coveringFor && ` · for ${p.coveringFor}`}</span></div>) : <span className="sub">None</span>);
  return (
    <>
      <PageHead title="My shifts" sub="Your weekly schedule, your patients and any patients you are covering." />
      <Card title="Next two weeks" sub="Your supervisor sets these. Tell them if you cannot come in." pad={false}><Loaded query={query}>{({ scheduled, days }) => { const shown = days.filter(d => d.away || d.shifts.length);
        return <>{!scheduled && <div className="cp"><div className="al info">You have no weekly schedule yet. These days come from the patients assigned to you.</div></div>}{shown.length ? <div className="tw"><table className="tbl"><thead><tr><th>Date</th><th>Shift</th><th>Ward</th><th>Your patients</th><th>Covering</th></tr></thead><tbody>
          {shown.flatMap(d => (d.away ? [<tr key={d.date}><td className="nm">{shortDay(d.date)}</td><td colSpan={4}><span className="sh L">On leave</span></td></tr>]
            : d.shifts.map(s => <tr key={d.date + s.shift} className={d.date === now.date && s.shift === now.shift ? 'hl' : ''}><td className="nm">{shortDay(d.date)}{d.date === now.date && <> <span className="bd confirmed">{s.shift === now.shift ? 'Now' : 'Today'}</span></>}</td><td>{shiftName(s.shift)}<div className="sub sm">{SHIFT_HOURS[s.shift]}</div></td><td>{s.ward || (scheduled && s.patients.some(p => p.cover) ? 'Extra shift' : '—')}</td><td>{names(s.patients.filter(p => !p.cover))}</td><td>{names(s.patients.filter(p => p.cover))}</td></tr>)))}
        </tbody></table></div> : <Empty icon="cal" title="No shifts in the next two weeks" body="Your supervisor adds your weekly schedule." />}</>; }}</Loaded></Card>
    </>
  );
}
