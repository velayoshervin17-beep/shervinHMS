// The choices of every dropdown that does not come from the backend, in one place.
// Each choice is [value, label]. The value is what the backend stores. Only free-text lists, such as SPECIALTIES,
// can be extended here alone; a value the backend checks must be added there too.
const readable = value => value[0] + value.slice(1).toLowerCase().replace(/_/g, ' ');
const codes = (...values) => values.map(v => [v, readable(v)]);
const texts = (...values) => values.map(v => [v, v]);

// Keeps a saved value that is no longer in the list, so opening and saving a record does not lose it.
export const withSaved = (options, saved) => (saved && !options.some(([v]) => v === saved) ? [[saved, saved], ...options] : options);

// Staff
export const SPECIALTIES = texts('Anesthesiology', 'Cardiology', 'Dermatology', 'Emergency Medicine', 'Endocrinology', 'Family Medicine', 'Gastroenterology', 'General Surgery', 'Geriatrics',
  'Hematology', 'Infectious Disease', 'Intensive Care', 'Internal Medicine', 'Nephrology', 'Neurology', 'Obstetrics & Gynecology', 'Oncology', 'Ophthalmology', 'Orthopedics', 'Otolaryngology (ENT)',
  'Pathology', 'Pediatrics', 'Psychiatry', 'Pulmonology', 'Radiology', 'Rehabilitation Medicine', 'Rheumatology', 'Urology');
export const EMPLOYEE_DOCUMENTS = [...codes('LICENSE', 'CONTRACT', 'CERTIFICATE'), ['EMPLOYEE_OTHER', 'Other']];
export const EMPLOYMENT_STATUS = codes('ACTIVE', 'ON_LEAVE', 'RESIGNED', 'RETIRED', 'TERMINATED');
// Morning 6 AM to 2 PM, afternoon 2 PM to 10 PM, night 10 PM to 6 AM (NursingSchedule.java).
export const SHIFTS = [['AM', 'Morning'], ['PM', 'Afternoon'], ['NT', 'Night']];
// The night shift belongs to the day it starts.
export const SHIFT_HOURS = { AM: '6 AM to 2 PM', PM: '2 PM to 10 PM', NT: '10 PM to 6 AM' };
export const ABSENCE_TYPES = [['LEAVE', 'Leave'], ['EMERGENCY', 'Emergency absence']];
export const VISIT_LENGTHS = [10, 15, 20, 30, 45, 60, 90].map(n => [n, `${n} minutes`]);

// Patients
export const SEX = codes('FEMALE', 'MALE');
export const BLOOD_TYPES = texts('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');
export const ALLERGY_SEVERITY = codes('MILD', 'MODERATE', 'SEVERE');
export const PATIENT_FLAGS = codes('FALL', 'INFECTION', 'CONDITION', 'ALLERGY');
export const CLINICAL_RECORD_TYPES = codes('PROGRESS_NOTE', 'CONSULTATION', 'PROCEDURE_NOTE');
export const HISTORY_TYPES = codes('CHRONIC_CONDITION', 'SURGERY', 'FAMILY_HISTORY', 'OTHER');
export const PATIENT_DOCUMENTS = [...codes('LAB_RESULT', 'IMAGING', 'CONSENT_FORM', 'REFERRAL_LETTER', 'INSURANCE_FORM'), ['MEDICAL_OTHER', 'Other']];

// Appointments and admissions
export const VISIT_TYPES = codes('CONSULTATION', 'FOLLOW_UP', 'PROCEDURE');
// OTHER needs a note.
export const CANCELLATION_REASONS = [['PATIENT_REQUEST', 'Patient asked to cancel'], ['DOCTOR_UNAVAILABLE', 'Doctor not available'], ['PATIENT_NOT_REACHED', 'Patient could not be reached'], ['BOOKED_BY_MISTAKE', 'Booked by mistake'], ['OTHER', 'Other']];
// OTHER needs a note.
export const RESCHEDULE_REASONS = [['PATIENT_REQUEST', 'Patient asked to move it'], ['DOCTOR_UNAVAILABLE', 'Doctor not available'], ['SCHEDULE_CONFLICT', 'Schedule conflict'], ['OTHER', 'Other']];
export const VISITED_BEFORE = codes('YES', 'NO', 'NOT_SURE');
export const ADMISSION_TYPES = codes('EMERGENCY', 'ELECTIVE', 'TRANSFER_IN');
export const ADMISSION_STATUS = codes('ADMITTED', 'DISCHARGED', 'CANCELLED');
export const REQUEST_PRIORITY = codes('LOW', 'NORMAL', 'HIGH', 'URGENT');
export const LEVELS_OF_CARE = codes('GENERAL', 'CLOSE_MONITORING', 'ISOLATION', 'INTENSIVE_CARE');
export const ROOM_TYPES = texts('Semi-private', 'Private', 'Ward', 'Isolation', 'ICU bay');

// Inpatient care
export const PLAN_STATUS = codes('ACTIVE', 'ON_HOLD', 'COMPLETED', 'DISCONTINUED');
export const PLAN_CATEGORIES = codes('MEDICATION', 'LABORATORY', 'IMAGING', 'PROCEDURE', 'DIET', 'ACTIVITY', 'MONITORING', 'NURSING_CARE', 'FOLLOW_UP');
// How often an order or nursing task is due. The backend works out the next time from this text (NursingSchedule.java).
export const TASK_FREQUENCY = texts('Once', 'Every hour', 'Every 2 hours', 'Every 4 hours', 'Every 6 hours', 'Every 8 hours', 'Every 12 hours', 'Every shift', 'Daily');
export const TASK_PRIORITY = codes('ROUTINE', 'HIGH', 'URGENT');
export const DOSE_OUTCOMES = codes('GIVEN', 'NOT_GIVEN', 'REFUSED', 'HELD', 'DELAYED');
export const MEDICATION_ROUTES = texts('Oral', 'IV', 'IM', 'SC', 'Inhalation', 'Topical', 'Rectal');
export const DOSE_UNITS = texts('mg', 'g', 'mcg', 'mL', 'units', 'L/min', 'tablet');
export const ALERT_CATEGORIES = [['CHANGE_IN_CONDITION', 'Change in patient condition'], ['ABNORMAL_OBSERVATION', 'Abnormal observation'], ['MEDICATION_ISSUE', 'Medication issue'], ['FALL_INJURY', 'Fall / injury'], ['EQUIPMENT_PROBLEM', 'Equipment problem'], ['OTHER', 'Other']];
