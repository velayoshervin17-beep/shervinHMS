import { ALERT_CATEGORIES, CANCELLATION_REASONS, RESCHEDULE_REASONS, SHIFT_HOURS, SHIFTS } from './options';

// How values from the backend are written on screen.
const DATE = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });

// A date without a time, such as a birth date. Built from its parts so no time zone can move it a day.
const toDay = value => { const [y, m, d] = value.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
// Days as date inputs hold them, such as 2026-12-25.
export const addDays = (day, n) => { const d = toDay(day); d.setDate(d.getDate() + n); return nowInput(d).slice(0, 10); };
export const weekStart = day => addDays(day, -((toDay(day).getDay() + 6) % 7));
export const dayName = day => toDay(day).toLocaleDateString('en-PH', { weekday: 'long' });
// Mon, Dec 28
const SHORT_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const shortDay = value => SHORT_DAY.format(toDay(value));
export const dateRange = (first, last) => (first === last ? fullDate(first) : `${fullDate(first)} – ${fullDate(last)}`);
const WEEK = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };
// ['MON', 'TUE', 'WED', 'SAT'] → Mon–Wed, Sat
export function weekdays(days) {
  const all = Object.keys(WEEK); const runs = [];
  all.forEach((d, i) => { if (!days.includes(d)) return; const last = runs.at(-1); if (last && last.at(-1) === i - 1) last.push(i); else runs.push([i]); });
  return runs.map(r => (r.length > 2 ? `${WEEK[all[r[0]]]}–${WEEK[all[r.at(-1)]]}` : r.map(i => WEEK[all[i]]).join(', '))).join(', ');
}
export const fullDate = value => (value ? DATE.format(toDay(value)) : '—');

export function age(dateOfBirth, now = new Date()) {
  const born = toDay(dateOfBirth); const years = now.getFullYear() - born.getFullYear();
  const hadBirthday = now.getMonth() > born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate());
  return hadBirthday ? years : years - 1;
}

// NO_ROLE is what a new account has until a role is chosen under Employees.
export const roleName = role => (role === 'NO_ROLE' ? 'No role yet' : readable(role));
// CLOSE_MONITORING → Close monitoring, PATIENT_IDS → Patient IDs
export const readable = value => (value ? value[0] + value.slice(1).toLowerCase().replace(/_/g, ' ').replace(/\bid(s?)\b/g, 'ID$1') : '—');
export const ageSex = p => `${age(p.dateOfBirth)} / ${readable(p.sex)}`;
export const bedName = number => (/^bed/i.test(number) ? number : `Bed ${number}`);
// Does a free bed suit the level of care the doctor asked for? Only the room and ward type tell, so some levels stay unknown.
export function bedFit(bed, level) {
  const special = bed.roomType === 'Isolation' ? 'ISOLATION' : bed.roomType === 'ICU bay' || /\b(icu|intensive)\b/i.test(bed.wardType || '') ? 'INTENSIVE_CARE' : null;
  if (level === 'ISOLATION') return special === level ? { is: 'yes', text: 'Isolation room' } : { is: 'no', text: 'Not an isolation room' };
  if (level === 'INTENSIVE_CARE') return special === level ? { is: 'yes', text: 'Intensive care bed' } : { is: 'no', text: 'Not intensive care' };
  if (level !== 'GENERAL') return { is: 'unknown' };
  if (special) return { is: 'no', text: special === 'ISOLATION' ? 'Isolation room' : 'Intensive care bed' };
  return bed.roomType || bed.wardType ? { is: 'yes', text: 'General care' } : { is: 'unknown' };
}
export const roomBed = l => `Room ${l.room} · ${bedName(l.bed)}`;
export const bedLabel = l => (l ? `${l.ward} · ${roomBed(l)}` : '—');
const SHIFT_NAMES = Object.fromEntries(SHIFTS);
export const shiftName = shift => SHIFT_NAMES[shift] || shift || '—';

// Morning shift, 6 AM to 2 PM
export const shiftHours = shift => `${shiftName(shift)} shift, ${SHIFT_HOURS[shift]}`;
const LONG_DATE = new Intl.DateTimeFormat('en-PH', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
export const longDate = value => LONG_DATE.format(toDay(value));
// The shift that is on now, and the day it started.
export function shiftNow(now = new Date()) {
  const h = now.getHours(); const day = new Date(now); if (h < 6) day.setDate(day.getDate() - 1);
  return { shift: h >= 6 && h < 14 ? 'AM' : h >= 14 && h < 22 ? 'PM' : 'NT', date: nowInput(day).slice(0, 10) };
}

// The day of admission is day 1.
export const dayOfStay = (admittedAt, now = new Date()) => Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - toDay(admittedAt)) / 86400000) + 1;

export const ALERT_CATEGORY = Object.fromEntries(ALERT_CATEGORIES);
const CANCELLATION_REASON = Object.fromEntries(CANCELLATION_REASONS);
// Patient asked to cancel: feels better. Null for an appointment cancelled before reasons were kept.
export const cancellation = a => [CANCELLATION_REASON[a.cancellationReason], a.cancellationNote].filter(Boolean).join(': ') || null;
const RESCHEDULE_REASON = Object.fromEntries(RESCHEDULE_REASONS);
export const rescheduling = m => [RESCHEDULE_REASON[m.reason], m.note].filter(Boolean).join(': ');
export const FLAG_TONE = { ALLERGY: 'r', FALL: 'o', INFECTION: 'p', CONDITION: 't' };

// 18:05:00 → 6:05 PM. Every time on screen is written this way.
export const clock = time => { const [h, m] = time.split(':'); return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`; };
// 18:05:00 → 18:05, the form a time input holds.
export const timeInput = time => time.slice(0, 5);
// 6:05 PM, 6 pm or 18:05 → 18:05. Null when it is not a time, or when AM or PM is missing.
export function parseTime(text) {
  const [, hour, minute = '00', half] = text.trim().match(/^(\d{1,2})(?::([0-5]\d))?\s*([ap]m)?$/i) || []; const h = Number(hour);
  if (hour == null || (half ? h < 1 || h > 12 : !text.includes(':') || h > 23 || (h >= 1 && h <= 12))) return null;
  return `${String(half ? (h % 12) + (half.toLowerCase() === 'pm' ? 12 : 0) : h).padStart(2, '0')}:${minute}`;
}
// The current date and time as date and datetime-local inputs hold them.
export const nowInput = (d = new Date()) => `${d.getFullYear()}-${[d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')}T${[d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')}`;
// A nurse enters only a clock time. It means the day that puts it closest after the due time, from 4 hours before to 20 hours after.
export function doneAt(dueAt, time) {
  const due = new Date(dueAt); const at = new Date(`${dueAt.slice(0, 10)}T${time}`); const hours = (at - due) / 3600000;
  if (hours < -4) at.setDate(at.getDate() + 1); else if (hours >= 20) at.setDate(at.getDate() - 1);
  return nowInput(at);
}
export const todayInput = () => nowInput().slice(0, 10);
