import { addDays, dateRange, fullDate } from '../format';
import { useDoctorAbsences } from '../queries';
import { Empty } from '../ui';

// Returns leaveOf(doctorId, date): the leave that includes the date, if any.
export function useDoctorLeave() {
  const { data } = useDoctorAbsences();
  return (doctorId, date) => data?.find(x => x.doctorProfileId === Number(doctorId) && x.firstDay <= date && x.lastDay >= date);
}

// In place of the free times on a day the doctor is on leave.
export function DoctorAway({ name, leave, onPick }) {
  const next = addDays(leave.lastDay, 1);
  return <Empty icon="cal" title={`${name} is on leave`} body={`${dateRange(leave.firstDay, leave.lastDay)}. Pick a later date or another doctor.`} action={<button type="button" className="btn" onClick={() => onPick(next)}>Go to {fullDate(next)}</button>} />;
}
