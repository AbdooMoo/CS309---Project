# UniTrack — Smart Attendance & Digital ID System
### CS 309 | Faculty of Science, Cairo University

UniTrack is a full-stack web application built with **React.js (Vite)**, **Node.js / Express.js**, and **MongoDB Atlas** to digitize classroom attendance, eliminate paper sign-in sheets, and provide verified digital student IDs.

---

## Problem Statement
Traditional paper-based attendance tracking in large university lecture halls at the Faculty of Science is slow, error-prone, and vulnerable to proxy check-ins where absent students are signed in by peers. Instructors spend valuable lecture time circulating sheets and manually transcribing records, while students lack real-time visibility into their attendance percentages and warning thresholds.

## Target Users
1. **Students:** Check in to active class sessions via dynamic QR codes, carry an official digital student ID, track attendance percentages per course, submit session reviews, and build combined attendance reports.
2. **Instructors:** Manage courses, open timed QR attendance sessions, project rotating QR codes, monitor live student check-ins in real time, and update attendance statuses.
3. **Administrators:** Oversee the entire platform with full CRUD control over Users, Courses, Sessions, and Attendance Records, plus profile and security management.

## Goals
- Replace 100% of manual paper attendance sheets with verifiable digital check-ins in under 10 seconds per student.
- Prevent proxy and duplicate check-ins through session-scoped QR tokens and server-side duplicate blocking (`409 Conflict`).
- Give students instant visibility into course attendance rates against the 75% exam qualification threshold.
- Centralize user, course, session, and attendance records in a single MongoDB Atlas database (`cs309_attendance`).

## How to Solve the Problem
UniTrack uses a decoupled three-tier architecture:
- **Client (`Front End/`):** Role-protected React SPA with dedicated portals for Students, Instructors, and Admins, backed by persistent session state (`AuthContext`) and validation helpers.
- **API Server (`Back End/`):** RESTful Express.js API enforcing server-side validation, duplicate check-in prevention, and role-aware operations.
- **Database (MongoDB Atlas):** Persistent collections (`users`, `courses`, `sessions`, `attendancerecords`, `reviews`) ensuring real-time synchronization between instructor projectors and student devices.

## Usage Patterns
1. **Onboarding & Authentication:** A new user registers via the Sign Up form (`Register.jsx`), activates their account through the email verification step, and logs in (`Login.jsx`) with role-based redirection.
2. **Live Attendance Cycle:**
   - **Instructor** opens a course in `InstructorDashboard`, clicks **Start attendance** (`NewSessionModal`), and projects the generated QR code and session token (`LiveQRModal`).
   - **Student** opens **Scan QR Code** in `Profile.jsx` (or scans the QR URL directly), records their attendance (`POST /api/attendance/checkin`), and immediately sees their updated attendance history.
   - **Instructor** sees the student's name appear live in the session modal and `InstructorRecords` table.
3. **Reviews & Multi-Course Report Cart:** Students rate and comment on sessions (`Reviews`) and select multiple courses into their **Report Cart** (`LandingPage` / `Profile` / `/reports-builder`) to generate a combined attendance summary.
4. **Administration:** Admins manage all users, courses, sessions, and attendance records with search, filtering, create/edit forms, and delete confirmation modals.

---

## Project Structure

```text
CS309-Project/
├── Back End/
│   ├── config/
│   │   ├── db.js
│   │   └── seed.js
│   ├── controllers/
│   │   ├── attendanceController.js
│   │   ├── courseController.js
│   │   ├── reviewController.js
│   │   ├── sessionController.js
│   │   └── userController.js
│   ├── models/
│   │   ├── AttendanceRecord.js
│   │   ├── Course.js
│   │   ├── Review.js
│   │   ├── Session.js
│   │   └── User.js
│   ├── routes/
│   │   ├── attendanceRoutes.js
│   │   ├── courseRoutes.js
│   │   ├── reviewRoutes.js
│   │   ├── sessionRoutes.js
│   │   └── userRoutes.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── Front End/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── context/
        │   └── AuthContext.jsx
        ├── pages/
        │   ├── admin/
        │   ├── auth/
        │   ├── dashboards/instructor/
        │   └── profile/
        ├── services/
        │   └── api.js
        ├── utils/
        │   └── validation.js
        ├── App.jsx
        ├── landingpage.jsx
        └── main.jsx
```

---

## Getting Started

```bash
# 1. Start Back End (configure Back End/.env first)
cd "Back End"
npm install
npm run dev

# 2. Start Front End
cd "Front End"
npm install
npm run dev
```
