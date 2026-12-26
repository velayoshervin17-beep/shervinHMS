import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QueryClient, keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from './api';
import { useAuth } from './auth';
import { API } from './constant';

// A retry helps only when the server was unreachable or failed, not when it refused.
export const newClient = () => new QueryClient({ defaultOptions: { queries: { staleTime: 10000, retry: (n, e) => n < 1 && (!e.status || e.status >= 500) } } });

// Reads shared by more than one screen. Each hook asks the backend once and shares the answer.

// { status: ['A', 'B'], q: '' } → ?status=A&status=B. Empty values are left out.
export function withQuery(path, params) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => [v].flat().forEach(x => { if (x !== '' && x != null) q.append(k, x); }));
  return `${path}?${q}`;
}

const useGet = (key, path, options) => useQuery({ queryKey: key, queryFn: () => request(path), ...options });
const useList = (name, path, params, enabled = true, options) => useGet([name, params], withQuery(path, params), { enabled, placeholderData: keepPreviousData, ...options });
// For lists that other people change while this one is open. Paused while the browser tab is hidden.
const LIVE = { refetchInterval: 20000 };

export const useWards = (enabled = true) => useGet(['wards'], API.WARDS.LIST, { enabled });
export const useWardBeds = id => useGet(['wards', String(id), 'beds'], API.WARDS.BEDS(id), { enabled: Boolean(id) });
// Names of active wards, for lists on pages whose users may not open the bed board.
export const useWardOptions = () => useGet(['ward-options'], API.WARDS.OPTIONS);
export const useDoctors = (enabled = true) => useGet(['doctors'], API.DOCTORS.LIST, { enabled });
export const useNurses = (enabled = true) => useGet(['nurses'], API.NURSES.LIST, { enabled });
export const useNurseWeek = from => useGet(['nurse-week', from], withQuery(API.NURSE_SCHEDULES.WEEK, { from }), { placeholderData: keepPreviousData });
export const useNurseBoard = params => useList('nurse-board', API.NURSE_ASSIGNMENTS.BOARD, params, true, LIVE);
// Every nurse with their patients and tasks in one shift of one day. With an admission, also what that patient needs then.
export const useNurseCandidates = params => useGet(['nurse-candidates', params], withQuery(API.NURSE_ASSIGNMENTS.CANDIDATES, params), { enabled: Boolean(params.date && params.shift) });
export const useDoctorAbsences = () => useGet(['doctor-absences'], API.DOCTORS.ABSENCES);
export const useDepartments = (enabled = true) => useGet(['departments'], API.DEPARTMENTS.LIST, { enabled });
export const usePatients = (params, enabled) => useList('patients', API.PATIENTS.LIST, params, enabled);
export const usePatient = id => useGet(['patient', String(id)], API.PATIENTS.DETAIL(id), { enabled: Boolean(id) });
// A link that works for a few minutes. It has no url when the patient has no photo.
export const usePatientPhoto = (id, enabled) => useGet(['patient', String(id), 'photo'], API.DOCUMENTS.PATIENT_PHOTO(id), { enabled, staleTime: 240000 }).data?.url;
export const useAdmissions = (params, enabled) => useList('admissions', API.ADMISSIONS.LIST, params, enabled, LIVE);
export const useAdmission = id => useGet(['admission', String(id)], API.ADMISSIONS.DETAIL(id));
export const useAdmissionRequests = (params, enabled) => useList('admission-requests', API.ADMISSION_REQUESTS.LIST, params, enabled, LIVE);
export const useAdmissionRequest = id => useGet(['admission-request', String(id)], API.ADMISSION_REQUESTS.DETAIL(id), { enabled: Boolean(id) });
// Beds a new patient could take now, with the one held for this request, if any.
export const useFreeBeds = requestId => useGet(['free-beds', requestId ?? null], API.ADMISSION_REQUESTS.FREE_BEDS(requestId), LIVE);
export const useAlerts = (params, enabled) => useList('patient-alerts', API.PATIENT_ALERTS.LIST, params, enabled, LIVE);
export const useAppointments = (params, enabled) => useList('appointments', API.APPOINTMENTS.LIST, params, enabled, LIVE);
export const useOutpatientVisits = (params, enabled = true) => useList('outpatient-visits', API.OUTPATIENT_VISITS.LIST, params, enabled, LIVE);
export const useOutpatientVisit = id => useGet(['outpatient-visit', String(id)], API.OUTPATIENT_VISITS.DETAIL(id), { enabled: Boolean(id) });
export const useOutpatientHistory = (patientId, enabled = true) => useGet(['outpatient-records', String(patientId)], API.OUTPATIENT_VISITS.PATIENT_RECORDS(patientId), { enabled: Boolean(patientId) && enabled });
// The OPD visit of one appointment, if it has already started.
export const useAppointmentOpd = (appointmentId, enabled = true) => useOutpatientVisits({ appointmentId, size: 1 }, enabled).data?.items?.[0] ?? null;
// Totals per day, department and status. from and to are required.
export const useAppointmentCounts = params => useList('appointment-counts', API.APPOINTMENTS.COUNTS, params, true, LIVE);
// Every appointment that matches, read page by page.
export async function fetchAllAppointments(params) {
  const items = []; let page = 0; let pages;
  do { const data = await request(withQuery(API.APPOINTMENTS.LIST, { ...params, page, size: 200 })); items.push(...data.items); pages = data.totalPages; page += 1; } while (page < pages);
  return items;
}
export const useAllAppointments = params => useQuery({ queryKey: ['appointments', 'all', params], queryFn: () => fetchAllAppointments(params), ...LIVE });
export const useUsers = params => useList('users', API.USERS.LIST, params);
export const useEmployees = params => useList('employees', API.EMPLOYEES.LIST, params);
export const useRoleOptions = () => useGet(['role-options'], API.USERS.ROLE_OPTIONS);
export const useAuditLogs = params => useList('audit-logs', API.AUDIT_LOGS.LIST, params);
export const useRecord = (key, path, enabled = true, options) => useGet(key, path, { ...options, enabled });
// One kind of record of an admission. path is a function from constant.js that takes the admission ID.
export const useStayRecord = (id, name, path, enabled, options) => useRecord(['admission', String(id), name], path(id), enabled, options);

// A doctor signs as themselves. Anyone else allowed to write must name the doctor, starting with the attending one.
export function useSigningDoctor(admission, label) {
  const { user } = useAuth(); const doctors = useDoctors(!user.doctorProfileId);
  if (user.doctorProfileId) return { fields: [], initial: {} };
  return { fields: [{ k: 'doctorProfileId', label, req: true, options: (doctors.data || []).map(d => [d.id, d.name]) }], initial: { doctorProfileId: admission.attendingDoctorId } };
}

// The record a notification points at with ?open=ID. rows(items) puts it first when it is not on this page of the list.
// row(id) gives the highlight, and scrolls to the row the first time it is shown.
export function useHighlight(name, path) {
  const [sp] = useSearchParams(); const id = Number(sp.get('open')) || null; const seen = useRef(null);
  const { data, error } = useGet([name, String(id)], path(id), { enabled: Boolean(id) });
  return {
    id, record: data, error,
    rows: items => (data && !items.some(x => x.id === id) ? [data, ...items] : items),
    row: x => (x === id ? { 'aria-current': true, ref: el => { if (el && seen.current !== id) { seen.current = id; el.scrollIntoView({ block: 'center' }); } } } : {}),
  };
}

// One change can touch patients, beds, requests and admissions, so everything on screen is read again.
export function useChange(options) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method = 'POST', body }) => request(path, { method, body }),
    onSettled: () => client.invalidateQueries(),
    ...options,
  });
}

// Waits until typing stops, so a search does not send one request per letter.
export function useDebounced(value, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => { const t = setTimeout(() => setSettled(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return settled;
}
