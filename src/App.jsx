import { HashRouter, Route, Routes, useOutletContext } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import AppShell from './AppShell';
import { Home, Login } from './pages/Guest';
import Booking from './pages/Booking';
import Dashboard from './pages/Dashboard';
import { AuditLogs, EmployeeRecord, Employees, Roles, UserAccount, Users } from './pages/Admin';
import { PatientList, PatientProfile } from './pages/Patients';
import { Appointments, BookAppointment } from './pages/Appointments';
import AppointmentCalendar from './pages/AppointmentCalendar';
import AppointmentDashboard from './pages/AppointmentDashboard';
import AppointmentDetails from './pages/AppointmentDetails';
import DoctorSchedules from './pages/DoctorSchedules';
import { OutpatientVisit, OutpatientVisits } from './pages/Outpatient';
import { AdmissionDashboard, AdmissionRequests, RequestDetails, AdmitForm, AdmissionConfirmed } from './pages/Admissions';
import { WardOverview, WardLayout, WardManage } from './pages/Wards';
import InpatientProfile from './pages/Inpatient';
import { NurseAssignments, NurseDashboard, NursingTasks } from './pages/Nursing';
import { MyShifts, NurseSchedules } from './pages/NurseSchedules';
import StaffLeave, { MyLeave } from './pages/StaffLeave';
import { PrintShiftList, RecordTasks } from './pages/NursingShift';
import Alerts from './pages/Alerts';
import AlertPage from './pages/AlertPage';
import Notifications from './pages/Notifications';
import { DoctorInpatients, RequestAdmission } from './pages/Doctor';

const Index = () => {
  const { guestView } = useOutletContext() || {};
  return useAuth().user && !guestView ? <Dashboard /> : <Home />;
};

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Index />} />
            <Route path="login" element={<Login />} />
            <Route path="book" element={<Booking />} />
            <Route path="admin/users" element={<Users />} />
            <Route path="admin/users/:id" element={<UserAccount />} />
            <Route path="admin/employees" element={<Employees />} />
            <Route path="admin/employees/:id" element={<EmployeeRecord />} />
            <Route path="admin/roles" element={<Roles />} />
            <Route path="admin/audit" element={<AuditLogs />} />
            <Route path="patients" element={<PatientList />} />
            <Route path="patients/:id" element={<PatientProfile />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="appointments/dashboard" element={<AppointmentDashboard />} />
            <Route path="appointments/calendar" element={<AppointmentCalendar />} />
            <Route path="appointments/:id" element={<AppointmentDetails />} />
            <Route path="appointments/book" element={<BookAppointment />} />
            <Route path="appointments/schedules" element={<DoctorSchedules />} />
            <Route path="outpatient" element={<OutpatientVisits />} />
            <Route path="outpatient/:id" element={<OutpatientVisit />} />
            <Route path="admissions" element={<AdmissionDashboard />} />
            <Route path="admissions/requests" element={<AdmissionRequests />} />
            <Route path="admissions/requests/:id" element={<RequestDetails />} />
            <Route path="admissions/new" element={<AdmitForm />} />
            <Route path="admissions/confirmed/:id" element={<AdmissionConfirmed />} />
            <Route path="wards" element={<WardOverview />} />
            <Route path="wards/manage" element={<WardManage />} />
            <Route path="wards/:id" element={<WardLayout />} />
            <Route path="inpatients/:id" element={<InpatientProfile />} />
            <Route path="nursing/assignments" element={<NurseAssignments />} />
            <Route path="nursing/schedules" element={<NurseSchedules />} />
            <Route path="nursing/shifts" element={<MyShifts />} />
            <Route path="my-leave" element={<MyLeave />} />
            <Route path="staff-leave" element={<StaffLeave />} />
            <Route path="nursing/my" element={<NurseDashboard />} />
            <Route path="nursing/tasks" element={<NursingTasks />} />
            <Route path="nursing/tasks/record" element={<RecordTasks />} />
            <Route path="nursing/tasks/print" element={<PrintShiftList />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="alerts/:id" element={<AlertPage />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="doctor" element={<DoctorInpatients />} />
            <Route path="doctor/request" element={<RequestAdmission />} />
            <Route path="*" element={null} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
