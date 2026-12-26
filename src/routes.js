import { matchPath } from 'react-router-dom';

// The one list of signed-in pages. The menu, the access check, the Back button and redirects all read it.
// module + action: the permission a page needs. any: one of these is enough. profile: also needs a doctor or nurse profile.
// Fixed paths come before paths with :id, because the first match wins.
export const PAGES = [
  { path: '/', label: 'Dashboard', icon: 'home', section: 'Overview' },
  { path: '/notifications', label: 'Notifications', parent: '/' },
  { path: '/my-leave', label: 'My leave', icon: 'cal', section: 'Overview', module: 'STAFF_LEAVE', profile: 'staff' },
  { path: '/patients', label: 'Patients', icon: 'user', section: 'Front office', module: 'PATIENTS' },
  { path: '/patients/:id', label: 'Patient record', parent: '/patients', module: 'PATIENTS' },
  { path: '/appointments/dashboard', label: 'Appointment dashboard', icon: 'grid', section: 'Front office', module: 'APPOINTMENTS', action: 'WRITE' },
  { path: '/appointments', label: 'Appointments', icon: 'cal', section: 'Front office', module: 'APPOINTMENTS' },
  { path: '/appointments/calendar', label: 'Calendar', icon: 'clock', section: 'Front office', module: 'APPOINTMENTS' },
  { path: '/appointments/book', label: 'Book appointment', parent: '/appointments', module: 'APPOINTMENTS', action: 'WRITE' },
  { path: '/appointments/schedules', label: 'Doctor schedules', icon: 'steth', section: 'Front office', parent: '/appointments', module: 'APPOINTMENTS' },
  { path: '/appointments/:id', label: 'Appointment', parent: '/appointments', module: 'APPOINTMENTS' },
  { path: '/outpatient', label: 'OPD visits', icon: 'steth', section: 'Front office', module: 'OUTPATIENT_VISITS' },
  { path: '/outpatient/:id', label: 'OPD visit', parent: '/outpatient', module: 'OUTPATIENT_VISITS' },
  { path: '/admissions', label: 'Admissions', icon: 'clip', section: 'Inpatient', module: 'ADMISSIONS' },
  { path: '/admissions/requests', label: 'Admission requests', icon: 'doc', section: 'Inpatient', count: 'req', module: 'ADMISSION_REQUESTS' },
  { path: '/admissions/requests/:id', label: 'Admission request', parent: '/admissions/requests', module: 'ADMISSION_REQUESTS' },
  { path: '/admissions/new', label: 'Admit patient', parent: '/admissions', module: 'ADMISSIONS', action: 'WRITE' },
  { path: '/admissions/confirmed/:id', label: 'Admission confirmed', parent: '/admissions', module: 'ADMISSIONS' },
  { path: '/wards', label: 'Wards & beds', icon: 'bed', section: 'Inpatient', module: 'WARDS_BEDS' },
  { path: '/doctor', label: 'My inpatients', icon: 'steth', section: 'Inpatient', module: 'ADMISSIONS', profile: 'doctorProfileId' },
  { path: '/doctor/request', label: 'Request admission', parent: '/doctor', module: 'ADMISSION_REQUESTS', action: 'WRITE' },
  { path: '/inpatients/:id', label: 'Inpatient profile', parent: '/admissions', module: 'ADMISSIONS' },
  { path: '/nursing/schedules', label: 'Nurse schedules', icon: 'cal', section: 'Inpatient', module: 'NURSE_ASSIGNMENTS', action: 'WRITE' },
  { path: '/staff-leave', label: 'Staff leave', icon: 'user', section: 'Inpatient', any: [['STAFF_LEAVE', 'WRITE'], ['STAFF_LEAVE', 'MANAGE']] },
  { path: '/nursing/assignments', label: 'Nurse assignments', icon: 'nurse', section: 'Inpatient', module: 'NURSE_ASSIGNMENTS' },
  { path: '/nursing/my', label: 'My patients', icon: 'nurse', section: 'Inpatient', module: 'ADMISSIONS', profile: 'nurseProfileId' },
  { path: '/nursing/shifts', label: 'My shifts', icon: 'cal', section: 'Inpatient', module: 'NURSE_ASSIGNMENTS', profile: 'nurseProfileId' },
  { path: '/nursing/tasks', label: 'Nursing tasks', icon: 'check', section: 'Inpatient', module: 'NURSING_TASKS' },
  { path: '/nursing/tasks/record', label: 'Record several tasks', parent: '/nursing/tasks', module: 'NURSING_TASKS', action: 'MANAGE' },
  { path: '/nursing/tasks/print', label: 'Print shift list', parent: '/nursing/tasks', module: 'NURSING_TASKS' },
  { path: '/alerts', label: 'Patient alerts', icon: 'bell', section: 'Inpatient', count: 'alert', module: 'PATIENT_ALERTS' },
  { path: '/alerts/:id', label: 'Patient alert', parent: '/alerts', module: 'PATIENT_ALERTS' },
  { path: '/admin/users', label: 'User accounts', icon: 'users', section: 'Administration', module: 'USER_ACCOUNTS' },
  { path: '/admin/users/:id', label: 'User account', parent: '/admin/users', module: 'USER_ACCOUNTS' },
  { path: '/admin/employees', label: 'Employees', icon: 'nurse', section: 'Administration', module: 'EMPLOYEES' },
  { path: '/admin/employees/:id', label: 'Employee', parent: '/admin/employees', module: 'EMPLOYEES' },
  { path: '/admin/roles', label: 'Roles & permissions', icon: 'shield', section: 'Administration', module: 'ROLES_PERMISSIONS' },
  { path: '/wards/manage', label: 'Ward & room setup', icon: 'grid', section: 'Administration', module: 'WARD_ROOM_SETUP' },
  { path: '/wards/:id', label: 'Ward', parent: '/wards', module: 'WARDS_BEDS' },
  { path: '/admin/audit', label: 'Audit logs', icon: 'log', section: 'Administration', module: 'AUDIT_LOGS' },
];

export const findPage = path => PAGES.find(p => matchPath({ path: p.path, end: true }, path.split('?')[0]));

// 'staff' means a doctor or a nurse.
const hasProfile = (profile, user) => !profile || Boolean(profile === 'staff' ? user?.doctorProfileId || user?.nurseProfileId : user?.[profile]);

export const canOpen = (page, { user, can }) =>
  (!page.module || can(page.module, page.action)) && (!page.any || page.any.some(([module, action]) => can(module, action))) && hasProfile(page.profile, user);

export const canOpenPath = (path, auth) => { const page = findPage(path); return Boolean(page) && canOpen(page, auth); };

// Menu sections with only the pages this user may open.
export function menuFor(auth) {
  const sections = [...new Set(PAGES.filter(p => p.section).map(p => p.section))];
  return sections
    .map(section => ({ section, items: PAGES.filter(p => p.section === section && canOpen(p, auth)) }))
    .filter(g => g.items.length);
}

// Where to go after signing in: the page asked for when this user may open it, otherwise the dashboard.
export function resolveAfterLogin(from, auth) {
  const path = from ? `${from.pathname}${from.search || ''}` : '/';
  return canOpenPath(path, auth) ? path : '/';
}

// Where each notification opens. The backend sends only a type and a record ID, never an address.
// ?open=ID shows the module's list with that record highlighted.
// module: a permission the page itself does not ask for, such as the one for a tab.
const NOTIFICATION_TARGETS = {
  PATIENT_ALERT_REPORTED: { path: id => `/alerts/${id}` },
  ADMISSION_REQUESTED: { path: id => `/admissions/requests/${id}` },
  ADMISSION_REQUEST_DECIDED: { path: id => `/admissions/requests?open=${id}` },
  PATIENT_ADMITTED: { path: id => `/inpatients/${id}` },
  APPOINTMENT_BOOKED: { path: id => `/appointments/${id}` },
  APPOINTMENT_RESCHEDULED: { path: id => `/appointments/${id}` },
  NURSE_ASSIGNED: { path: id => `/inpatients/${id}` },
  NURSE_COVER_ASSIGNED: { path: () => '/nursing/shifts' },
  NURSE_COVER_ENDED: { path: () => '/nursing/shifts' },
  LEAVE_REQUESTED: { path: () => '/staff-leave?show=REQUESTED' },
  LEAVE_DECIDED: { path: () => '/my-leave' },
  NURSE_AWAY: { path: () => '/staff-leave' },
  DOCTOR_AWAY: { path: () => '/appointments?toMove=true&to=' },
  DISCHARGE_REQUESTED: { path: id => `/inpatients/${id}?tab=Discharge`, module: 'DISCHARGES' },
  USER_REGISTERED: { path: id => `/admin/users/${id}` },
};

// A type this app does not know opens the notification list. denied: the user no longer has access to the page.
export function resolveNotification(n, auth) {
  const target = NOTIFICATION_TARGETS[n.type];
  if (!target || n.referenceId == null) return { path: '/notifications', denied: false };
  const path = target.path(n.referenceId);
  return { path, denied: !canOpenPath(path, auth) || Boolean(target.module && !auth.can(target.module)) };
}

// The nearest parent this user may open. Used by Back when there is no earlier page.
export function parentOf(path, auth) {
  const parent = findPage(path)?.parent;
  return parent && canOpenPath(parent, auth) ? parent : '/';
}
