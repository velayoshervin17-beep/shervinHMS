import { addDays, todayInput } from '../format';
import { useAppointmentCounts } from '../queries';
import { LoadError, Stat } from '../ui';

export const total = (counts, test) => counts.filter(test).reduce((sum, c) => sum + c.count, 0);
const WAITING = ['PENDING', 'CONFIRMED', 'RESCHEDULED'];

// From the start of this month until 30 days from now. One answer serves every total on the page.
export const useMonthAhead = doctorId => { const today = todayInput(); return useAppointmentCounts({ from: `${today.slice(0, 7)}-01`, to: addDays(today, 30), doctorId }); };

export function AppointmentTotals({ query, mine, children }) {
  const { data, error, refetch } = query; const today = todayInput();
  if (error && !data) return <LoadError error={error} retry={refetch} />;
  const n = (test, list = data) => (list ? total(list, test) : '—'); const isToday = c => c.date === today; const active = c => c.status !== 'CANCELLED';
  return (
    <div className="stats auto">
      <Stat label={mine ? 'My visits today' : 'Today'} value={n(c => isToday(c) && active(c))} icon="cal" note={data && `${n(c => isToday(c) && WAITING.includes(c.status))} still to come`} />
      <Stat label={mine ? 'My upcoming visits' : 'Upcoming'} value={n(c => c.date > today && WAITING.includes(c.status))} icon="clock" note="Next 30 days" />
      {children}
      <Stat label={mine ? 'My completed today' : 'Completed today'} value={n(c => isToday(c) && c.status === 'COMPLETED')} icon="check" tone="g" note={data && `${n(c => c.date <= today && c.date.slice(0, 7) === today.slice(0, 7) && c.status === 'COMPLETED')} this month`} />
      <Stat label={mine ? 'My cancelled today' : 'Cancelled today'} value={n(c => isToday(c) && c.status === 'CANCELLED')} icon="x" tone="r" note="Of today's visits" />
    </div>
  );
}
