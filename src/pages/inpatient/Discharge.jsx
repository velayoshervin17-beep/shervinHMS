import { useState } from 'react';
import { Can, useAuth } from '../../auth';
import { API } from '../../constant';
import { fullDate, todayInput } from '../../format';
import { useChange, useSigningDoctor, useStayRecord } from '../../queries';
import { useStore } from '../../store';
import { fullDateTime } from '../../time';
import FormModal from '../../components/FormModal';
import { Card, Confirm, Empty, LoadError } from '../../ui';

const CHECKLIST = [['order', 'Physician discharge order'], ['summary', 'Discharge summary'], ['reconciliation', 'Medication reconciliation'], ['instructions', 'Patient instructions'], ['followUp', 'Follow-up appointment, if applicable'], ['clearance', 'Administrative clearance']];
const ORDER = [
  { k: 'diagnosis', label: 'Discharge diagnosis', type: 'area', req: true, full: true }, { k: 'instructions', label: 'Discharge instructions', type: 'area', req: true, full: true },
  { k: 'followUp', label: 'Follow-up recommendations', type: 'area' }, { k: 'medicationInstructions', label: 'Medication instructions', type: 'area' }, { k: 'dischargeDate', label: 'Discharge date', type: 'date', req: true },
];

// The doctor writes the order. Admission staff finish the checklist and discharge the patient.
export default function Discharge({ a, admitted }) {
  const { can } = useAuth(); const { toast } = useStore(); const [edit, setEdit] = useState(null); const [confirm, setConfirm] = useState(false); const doctor = useSigningDoctor(a, 'Physician');
  const { data, error, refetch } = useStayRecord(a.id, 'discharge-order', API.ADMISSIONS.DISCHARGE_ORDER);
  const failed = e => toast('Not saved', e.message, 'bad'); const check = useChange({ onError: failed });
  const finish = useChange({ onSuccess: () => toast('Patient discharged', 'The bed is now being cleaned. Mark it available afterwards.'), onError: failed });
  const form = edit && <FormModal title="Discharge order" sub={a.patient.fullName} fields={[...ORDER, ...doctor.fields]} initial={edit} saveLabel="Save order" done="Discharge order saved" toRequest={body => ({ path: API.ADMISSIONS.DISCHARGE_ORDER(a.id), method: 'PUT', body })} onClose={() => setEdit(null)} />;
  if (error?.status === 404) return <><Card><Empty icon="door" title="No discharge order" body={admitted ? 'The physician writes the order. Admission staff then complete the discharge.' : 'This admission was closed without one.'} action={admitted && <Can module="DISCHARGES" action="WRITE"><button className="btn p" onClick={() => setEdit({ dischargeDate: todayInput(), ...doctor.initial })}>Write discharge order</button></Can>} /></Card>{form}</>;
  if (!data) return error ? <LoadError error={error} retry={refetch} /> : <div className="loading">Loading…</div>;
  const process = admitted && can('DISCHARGES', 'MANAGE'); const done = CHECKLIST.filter(([k]) => data.checklist[k]).length;
  return (
    <>
      <div className="split r380">
        <Card title="Discharge order" sub={`${data.requestingDoctor} · ${fullDateTime(data.requestedAt)}`} actions={admitted && <Can module="DISCHARGES" action="WRITE"><button className="btn sm" onClick={() => setEdit({ ...data, ...(doctor.initial.doctorProfileId && { doctorProfileId: data.requestingDoctorId }) })}>Edit</button></Can>}>
          <dl className="kv">{[['Discharge date', fullDate(data.dischargeDate)], ['Discharge diagnosis', data.diagnosis], ['Discharge instructions', data.instructions], ['Follow-up', data.followUp], ['Medication instructions', data.medicationInstructions], ...(data.approvedAt ? [['Discharged by', `${data.approvedBy}, ${fullDateTime(data.approvedAt)}`]] : [])].map(([k, x]) => <div key={k}><dt>{k}</dt><dd className="pre">{x || '—'}</dd></div>)}</dl></Card>
        <Card title="Discharge checklist" sub={`${done} of ${CHECKLIST.length} complete`} pad={false}>
          {CHECKLIST.map(([k, label]) => <label key={k} className="chk"><input type="checkbox" checked={data.checklist[k]} disabled={!process || k === 'order' || check.isPending} onChange={e => check.mutate({ path: API.ADMISSIONS.DISCHARGE_CHECKLIST(a.id), method: 'PATCH', body: { [k]: e.target.checked } })} />{label}</label>)}
          {admitted && <div className="cp col">{process ? <><button className="btn p" disabled={!data.readyForApproval || finish.isPending} onClick={() => setConfirm(true)}>Discharge patient</button>{!data.readyForApproval && <span className="hint">Finish every item first.</span>}</> : <div className="sub sm">Admission staff complete the checklist and the discharge.</div>}</div>}
        </Card>
      </div>
      {form}
      {confirm && <Confirm title={`Discharge ${a.patient.fullName}?`} confirmLabel="Discharge patient" body="This closes the admission, ends the nurse assignments and sends the bed to cleaning. The records stay but can no longer be changed." onCancel={() => setConfirm(false)} onConfirm={() => { finish.mutate({ path: API.ADMISSIONS.DISCHARGE(a.id), body: {} }); setConfirm(false); }} />}
    </>
  );
}
