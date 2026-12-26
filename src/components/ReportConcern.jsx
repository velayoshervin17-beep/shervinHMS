import { API } from '../constant';
import { ALERT_CATEGORIES } from '../options';
import FormModal from './FormModal';
import WithAdmission from './AdmissionPicker';

const FIELDS = [
  { k: 'category', label: 'Concern category', req: true, options: ALERT_CATEGORIES }, { k: 'vitals', label: 'Vital signs, if relevant', maxLength: 255 },
  { k: 'description', label: 'Description', type: 'area', req: true, full: true },
  { k: 'symptoms', label: 'Observed symptoms', type: 'area' }, { k: 'actionsTaken', label: 'Actions already taken', type: 'area' },
  { k: 'notes', label: 'Notes', type: 'area', full: true }, { k: 'urgent', label: 'This is urgent', type: 'check' },
];

export const UrgentNote = () => <div className="al bad"><b>Urgent: follow the hospital's emergency protocol now. Do not wait for a reply here.</b></div>;

export default function ReportConcern({ admission, onClose }) {
  return <WithAdmission admission={admission} title="Report patient concern" onClose={onClose}>{a => (
    <FormModal title="Report patient concern" sub={`${a.patient.fullName} · notifies ${a.attendingDoctor}`} fields={FIELDS} initial={{ urgent: false }} saveLabel="Submit concern" done="Concern reported"
      note={v => v.urgent && <UrgentNote />} toRequest={body => ({ path: API.ADMISSIONS.PATIENT_ALERTS(a.id), body })} onClose={onClose} />
  )}</WithAdmission>;
}
