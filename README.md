# ITU Learn — Student-Developed LMS

**Course:** CS150 — Applications of ICT & AI (Fall 2026)  
**Student:** Saad Ahmed Khan (`BSAI26041`)  
**Live Site:** https://saadlahore12-pixel.github.io/BSAI26041-lms-itu/  
**Repository:** https://github.com/saadlahore12-pixel/BSAI26041-lms-itu  

> *Note: This is a student-developed prototype for Lab 14, not an official ITU system.*

## Features
- **Authentication:** Firebase Email/Password login and registration.
- **Role-Based Access:** New accounts default to `student` (enforced by Firestore Security Rules). Instructors are assigned manually in Firestore and can create courses and assignments.
- **Courses & Assignments:** Browse courses, view details, create assignments (instructor), and mark assignments completed with persistent tracking (student).
- **Theme:** Clean light academic UI (white, soft yellow, and ITU navy blue).

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript (ES Modules)
- **Backend:** Firebase Authentication & Cloud Firestore
- **Hosting:** GitHub Pages