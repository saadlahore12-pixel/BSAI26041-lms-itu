import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  addDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBVt4CiGa4MV1uxa2mrgjxY67RGZXMblqw",
  authDomain: "itu-lms-bsai26041.firebaseapp.com",
  projectId: "itu-lms-bsai26041",
  storageBucket: "itu-lms-bsai26041.firebasestorage.app",
  messagingSenderId: "661289494206",
  appId: "1:661289494206:web:6a9ab6e4ed08c5c9eda0ef"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// App State
let currentUser = null;
let currentProfile = null;
let coursesCache = [];
let assignmentsCache = [];
let completionsSet = new Set();
let selectedCourseId = null;

// UI Helpers
function showToast(msg, isError = false) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.style.background = isError ? "#b91c1c" : "#0f2a56";
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3500);
}

window.switchView = function (viewName) {
  document.querySelectorAll(".view-section").forEach((sec) => sec.classList.add("hidden"));
  document.getElementById(`view-${viewName}`).classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
};

// Navigation Buttons
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

// Auth Tabs Toggle
document.getElementById("tab-login").addEventListener("click", () => {
  document.getElementById("tab-login").classList.add("active");
  document.getElementById("tab-register").classList.remove("active");
  document.getElementById("login-form").classList.remove("hidden");
  document.getElementById("register-form").classList.add("hidden");
});

document.getElementById("tab-register").addEventListener("click", () => {
  document.getElementById("tab-register").classList.add("active");
  document.getElementById("tab-login").classList.remove("active");
  document.getElementById("register-form").classList.remove("hidden");
  document.getElementById("login-form").classList.add("hidden");
});

// Register New User (Role enforced as 'student' by Firestore Rules)
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const rollNo = document.getElementById("reg-roll").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      name,
      rollNo,
      email,
      role: "student",
      createdAt: serverTimestamp()
    });
    showToast("Account created! Signed in as Student.");
    e.target.reset();
  } catch (err) {
    showToast(err.message, true);
  }
});

// Login Existing User
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showToast("Signed in successfully!");
    e.target.reset();
  } catch (err) {
    showToast(err.message, true);
  }
});

// Logout
document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  showToast("Logged out.");
});

// Auth State Observer
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUser = null;
    currentProfile = null;
    document.getElementById("auth-view").classList.remove("hidden");
    document.getElementById("app-view").classList.add("hidden");
    document.getElementById("nav-links").classList.add("hidden");
    return;
  }

  currentUser = user;
  const userSnap = await getDoc(doc(db, "users", user.uid));
  currentProfile = userSnap.exists()
    ? userSnap.data()
    : { name: user.email.split("@")[0], rollNo: "ITU", role: "student" };

  document.getElementById("nav-user-name").textContent = currentProfile.name;
  document.getElementById("nav-user-role").textContent = currentProfile.role;
  document.getElementById("welcome-heading").textContent = `Welcome, ${currentProfile.name}!`;

  // Show/hide Instructor-only buttons
  const isInstructor = currentProfile.role === "instructor";
  document.querySelectorAll(".instructor-only").forEach((el) => {
    el.classList.toggle("hidden", !isInstructor);
  });

  document.getElementById("auth-view").classList.add("hidden");
  document.getElementById("app-view").classList.remove("hidden");
  document.getElementById("nav-links").classList.remove("hidden");

  switchView("dashboard");
  await refreshAllData();
});

// Fetch Courses, Assignments, and User Completions from Firestore
async function refreshAllData() {
  try {
    const courseSnap = await getDocs(query(collection(db, "courses"), orderBy("createdAt", "desc")));
    coursesCache = courseSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const assignSnap = await getDocs(query(collection(db, "assignments"), orderBy("deadline", "asc")));
    assignmentsCache = assignSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const compSnap = await getDocs(collection(db, "completions"));
    completionsSet.clear();
    compSnap.forEach((d) => {
      const data = d.data();
      if (data.userId === currentUser.uid) {
        completionsSet.add(data.assignmentId);
      }
    });

    renderDashboard();
    renderCourses();
    renderAllAssignments();
    if (selectedCourseId) openCourseDetails(selectedCourseId);
  } catch (err) {
    showToast("Error loading data: " + err.message, true);
  }
}

// Render Dashboard
function renderDashboard() {
  const totalCourses = coursesCache.length;
  const completedCount = assignmentsCache.filter((a) => completionsSet.has(a.id)).length;
  const pendingCount = assignmentsCache.length - completedCount;

  document.getElementById("stat-courses").textContent = totalCourses;
  document.getElementById("stat-pending").textContent = pendingCount;
  document.getElementById("stat-completed").textContent = completedCount;

  const dashCourses = document.getElementById("dash-courses-list");
  dashCourses.innerHTML = coursesCache.length
    ? coursesCache
        .slice(0, 4)
        .map(
          (c) => `
        <div class="list-item">
          <div>
            <div class="item-title">${c.code} — ${c.name}</div>
            <div class="item-sub">Instructor: ${c.instructor}</div>
          </div>
          <button class="btn btn-outline" onclick="openCourseDetails('${c.id}')">Open</button>
        </div>`
        )
        .join("")
    : `<p class="item-sub">No courses added yet.</p>`;

  const dashAssign = document.getElementById("dash-assignments-list");
  dashAssign.innerHTML = assignmentsCache.length
    ? assignmentsCache
        .slice(0, 4)
        .map((a) => {
          const isDone = completionsSet.has(a.id);
          return `
          <div class="list-item ${isDone ? "completed" : ""}">
            <div>
              <div class="item-title">${a.title}</div>
              <div class="item-sub">${a.courseCode} • Due: ${a.deadline}</div>
            </div>
            <span class="status-pill ${isDone ? "status-done" : "status-pending"}">
              ${isDone ? "Completed" : "Pending"}
            </span>
          </div>`;
        })
        .join("")
    : `<p class="item-sub">No assignments posted yet.</p>`;
}

// Render Courses Grid
function renderCourses() {
  const grid = document.getElementById("courses-grid");
  grid.innerHTML = coursesCache.length
    ? coursesCache
        .map(
          (c) => `
        <div class="course-card">
          <div>
            <span class="course-code-tag">${c.code}</span>
            <h3>${c.name}</h3>
            <p class="course-meta">Instructor: ${c.instructor}</p>
            <p class="course-desc" style="margin-top:0.6rem;">${c.description}</p>
          </div>
          <button class="btn btn-primary" onclick="openCourseDetails('${c.id}')">View Course Details</button>
        </div>`
        )
        .join("")
    : `<p class="item-sub">No courses available yet. Instructors can add courses above.</p>`;
}

// Instructor: Add Course Form Handlers
document.getElementById("open-course-modal-btn").addEventListener("click", () => {
  document.getElementById("add-course-card").classList.remove("hidden");
});
document.getElementById("cancel-course-btn").addEventListener("click", () => {
  document.getElementById("add-course-card").classList.add("hidden");
});

document.getElementById("add-course-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = document.getElementById("course-code").value.trim().toUpperCase();
  const name = document.getElementById("course-name").value.trim();
  const instructor = document.getElementById("course-instructor").value.trim();
  const description = document.getElementById("course-desc").value.trim();

  try {
    await addDoc(collection(db, "courses"), {
      code,
      name,
      instructor,
      description,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp()
    });
    showToast(`Course ${code} added!`);
    e.target.reset();
    document.getElementById("add-course-card").classList.add("hidden");
    await refreshAllData();
  } catch (err) {
    showToast("Permission denied or error: " + err.message, true);
  }
});

// Course Details View
window.openCourseDetails = function (courseId) {
  selectedCourseId = courseId;
  const course = coursesCache.find((c) => c.id === courseId);
  if (!course) return;

  switchView("course-details");
  document.getElementById("assign-target-course-name").textContent = `${course.code} (${course.name})`;

  document.getElementById("course-detail-header").innerHTML = `
    <span class="course-code-tag">${course.code}</span>
    <h2 style="color:var(--itu-blue); margin-bottom:0.3rem;">${course.name}</h2>
    <p class="course-meta" style="margin-bottom:0.8rem;"><strong>Instructor:</strong> ${course.instructor}</p>
    <p class="course-desc">${course.description}</p>
  `;

  const courseAssignments = assignmentsCache.filter((a) => a.courseId === courseId);
  const listEl = document.getElementById("course-assignments-list");
  listEl.innerHTML = courseAssignments.length
    ? courseAssignments.map((a) => renderAssignmentRow(a)).join("")
    : `<p class="item-sub">No assignments posted for this course yet.</p>`;
};

// Instructor: Add Assignment Form Handlers
document.getElementById("open-assign-modal-btn").addEventListener("click", () => {
  document.getElementById("add-assignment-card").classList.remove("hidden");
});
document.getElementById("cancel-assign-btn").addEventListener("click", () => {
  document.getElementById("add-assignment-card").classList.add("hidden");
});

document.getElementById("add-assignment-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const course = coursesCache.find((c) => c.id === selectedCourseId);
  if (!course) return;

  const title = document.getElementById("assign-title").value.trim();
  const deadline = document.getElementById("assign-deadline").value;
  const description = document.getElementById("assign-desc").value.trim();

  try {
    await addDoc(collection(db, "assignments"), {
      courseId: course.id,
      courseCode: course.code,
      title,
      deadline,
      description,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp()
    });
    showToast("Assignment published!");
    e.target.reset();
    document.getElementById("add-assignment-card").classList.add("hidden");
    await refreshAllData();
  } catch (err) {
    showToast("Permission denied or error: " + err.message, true);
  }
});

// Render All Assignments View
function renderAllAssignments() {
  const listEl = document.getElementById("all-assignments-list");
  listEl.innerHTML = assignmentsCache.length
    ? assignmentsCache.map((a) => renderAssignmentRow(a)).join("")
    : `<p class="item-sub">No assignments available across courses.</p>`;
}

function renderAssignmentRow(a) {
  const isDone = completionsSet.has(a.id);
  return `
    <div class="list-item ${isDone ? "completed" : ""}">
      <div style="max-width: 680px;">
        <div class="item-title">[${a.courseCode}] ${a.title}</div>
        <div class="item-sub">${a.description}</div>
        <div class="item-sub"><strong>Deadline:</strong> ${a.deadline}</div>
      </div>
      <div style="display:flex; align-items:center; gap:0.6rem;">
        <span class="status-pill ${isDone ? "status-done" : "status-pending"}">
          ${isDone ? "Completed" : "Pending"}
        </span>
        <button class="btn ${isDone ? "btn-outline" : "btn-primary"}" onclick="toggleCompletion('${a.id}')">
          ${isDone ? "Undo" : "Mark Completed"}
        </button>
      </div>
    </div>
  `;
}

// Toggle Assignment Completion in Firestore
window.toggleCompletion = async function (assignmentId) {
  const docId = `${currentUser.uid}_${assignmentId}`;
  const docRef = doc(db, "completions", docId);

  try {
    if (completionsSet.has(assignmentId)) {
      await deleteDoc(docRef);
      showToast("Marked as pending.");
    } else {
      await setDoc(docRef, {
        userId: currentUser.uid,
        assignmentId,
        completedAt: serverTimestamp()
      });
      showToast("Assignment marked as completed!");
    }
    await refreshAllData();
  } catch (err) {
    showToast(err.message, true);
  }
};