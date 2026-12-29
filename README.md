<<<<<<< HEAD

# Shervin HMS (React)

The front end for the Hospital Management System, built from the HMS wireframes:
admin, patients, appointments, outpatient visits (OPD), and the inpatient module (admission, wards & beds,
treatment plans, medication orders and MAR, nurse assignments, nursing tasks, vital signs, alerts, discharge).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

The dev server forwards `/api` to Spring Boot at `http://localhost:8080`, so start the backend first.
Set `HMS_API_TARGET` before `npm run dev` if the backend runs on another address. On Netlify,
set `VITE_API_URL` to the backend's address (no `/api` at the end); the build tells Netlify to forward `/api` there.
Deploy again after changing it.

## Signing in and permissions

Guests see a header, the public pages and a footer. After sign-in both are hidden and the app menu takes over.

- `src/auth.jsx` is the React Context for the signed-in user. `useAuth()` gives `user`, `can(module, action)`, `login`
  and `logout`. Wrap anything that needs a permission in `<Can module="VITAL_SIGNS" action="WRITE">`.
- `src/routes.js` lists every page once, with the permission it needs. The menu, page access, Back labels and the
  page opened after sign-in all read this list, so a new page is added there and in `src/App.jsx`.
- `src/pageHistory.jsx` remembers the pages opened. `useBack()` returns to the page the user came from.
- `src/constant.js` holds every backend endpoint.
- Notifications: the backend sends a type and a record ID. `NOTIFICATION_TARGETS` in `src/routes.js` decides which page
  each type opens. Add new types there.

Hiding a button or page is for convenience only. The backend checks each request.

## Where the data comes from

Every screen reads and saves through the backend. The old sample file, `public/data/db.json`, is no longer used.

Photos, ID pictures and documents go straight from the browser to file storage with short-lived links from the backend
(`src/uploads.js`). The storage key is only in the backend. Without it HMS works, but uploads say that storage is not set up.

Not in the app yet: lab and imaging orders, progress notes, password reset, and staying signed in
longer than the token lasts.

## Try each role

Sign in with an account that has the role. What each role sees follows the permissions saved in the backend.

A good walkthrough of an admission:

1. **Doctor** → My inpatients → Request admission.
2. **Admission Staff** → Admission requests → open the request → Approve → Reserve a bed → Admit patient.
3. **Nurse Supervisor** → Nurse assignments → Assign nurse. The nurse gets a notification.
4. **Doctor** → open the patient → write the treatment plan and a medication order with times.
5. **Nurse** → My patients → open the patient → record a dose in the MAR, vital signs and a task, or report a concern.
   Without a phone or tablet: Nursing tasks → Print shift list, write on paper during the round, then Record several at the computer.
   If the patient is assigned to another nurse, HMS asks who did the task and keeps that apart from who entered it.
6. **Doctor** → Patient alerts → acknowledge and answer. Then open the patient → Discharge → write the order.
7. **Admission Staff** → open the notification → finish the checklist → Discharge patient. The bed goes to Cleaning; mark it
   Available from Wards & beds. Transfers are on the Accommodation tab.

Appointments: **Admin** → Appointments → Doctor schedules → Add schedule. Then **Front Desk** → Book appointment →
on the day, open it → Check in → Mark completed. A doctor without a schedule cannot be booked.

Outpatient visit (OPD): **Front Desk** → Book appointment → Check in (the appointment must be linked to a patient record).
Then **Doctor** → open the checked-in appointment → Start OPD visit (or the … menu in Appointments). Record vital signs,
write a consultation note and prescriptions, and optionally Request admission. Completing the visit also completes the
appointment. The Overview tab and the patient record's Outpatient visits tab keep every note and prescription for doctors
to look back on later. A visit cannot be changed after it is completed.

Staff: **Super Admin** → User accounts → Create user (name and email only). Only a super admin creates users. The account
starts with the default password (`DEFAULT_USER_PASSWORD` in the backend), which the person must change at first sign-in, and no role. Then **Admin** → Employees → Edit:
choose the role and fill in the doctor or nurse details in the same dialog, so they can be booked or assigned. The … menu of an account activates,
deactivates or resets the password, except a super admin's. Roles & permissions shows each module by View, Write, Edit and Manage.

## Where the business rules live

The backend holds the rules, and records who did what in the audit log.

The app has no clinical thresholds: it shows readings as recorded and does not suggest diagnoses, doses or treatment.

## Project layout

```
src/constant.js            every backend endpoint
src/options.js             every hard-coded dropdown choice
src/api.js                 calls the backend
src/auth.jsx               signed-in user and permissions (React Context)
src/routes.js              page list with permissions
src/pageHistory.jsx        Back button history
src/notifications.jsx      bell, unread count, notification rows
src/time.js                "5 minutes ago" and full dates
src/AppShell.jsx           guest header and footer, or the signed-in app
src/store.jsx              toast messages
src/queries.js             reads and changes shared by the connected screens
src/uploads.js             size limits and sending photos, IDs and documents
src/format.js              ages, dates, bed names and readable labels
src/ui.jsx                 shared UI pieces (badges, modals, fields, tabs)
src/Layout.jsx             sidebar + top bar
src/pages/...              screens
src/components/...         form dialog, bed and patient pickers, report concern, alert table
```

=======

# shervinHMS

A web-based Hospital Management System built with Java Spring Boot, featuring patient management, appointment scheduling, outpatient and inpatient workflows, electronic medical records, bed management, and dynamic role-based access control.

> > > > > > > 1e030b1101ae9a80133f2d51d25a7ee403b3da38
