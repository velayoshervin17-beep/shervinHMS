// Dates from the backend. The offset in the value is used when there is one, otherwise it is hospital time.
const DATE_TIME = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const UNITS = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];

export const fullDateTime = value => (value ? DATE_TIME.format(new Date(value)) : '—');

// 8:00 AM when it is today, otherwise Dec 23, 8:00 AM
const TIME = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' });
const DAY_TIME = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const dueTime = (value, today = new Date()) => { const d = new Date(value); return (d.toDateString() === today.toDateString() ? TIME : DAY_TIME).format(d); };

// "just now", "5 minutes ago", "1 day ago"
export function timeAgo(value, now = Date.now()) {
  const seconds = Math.floor((now - new Date(value)) / 1000);
  const [unit, size] = UNITS.find(([, s]) => seconds >= s) || [];
  if (!unit) return 'just now';
  const n = Math.floor(seconds / size);
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}
