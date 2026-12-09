let EVENTS_DATA = [];
let SCHEDULE_DATA = { day1: [], day2: [] };
let ORGANIZER_REGS = [];
let CLOUD_ORGANIZERS = [];
let activeCategory = "all";
let activeDay = "day1";

const STORAGE_KEY = "robofiesta_2026_registrations";
const THEME_KEY = "robofiesta_2026_theme";
const ORG_AUTH_KEY = "robofiesta_2026_org_auth";
const LOCAL_ORGS_KEY = "robofiesta_2026_local_organizers";

const DEFAULT_MASTER = {
  name: "Master Organizer",
  username: "admin",
  password: "robofiesta2026",
  isMaster: true
};

function getLocalRegs() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function saveLocalReg(entry) {
  const list = getLocalRegs();
  list.unshift(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function getExtraLocalOrganizers() {
  try { return JSON.parse(localStorage.getItem(LOCAL_ORGS_KEY)) || []; }
  catch { return []; }
}

function getAllLocalOrganizers() {
  return [DEFAULT_MASTER, ...getExtraLocalOrganizers()];
}

function saveLocalOrganizer(org) {
  const extra = getExtraLocalOrganizers();
  extra.push(org);
  localStorage.setItem(LOCAL_ORGS_KEY, JSON.stringify(extra));
}

function removeLocalOrganizer(username) {
  const filtered = getExtraLocalOrganizers().filter((o) => o.username !== username);
  localStorage.setItem(LOCAL_ORGS_KEY, JSON.stringify(filtered));
}

function getOrgSession() {
  try { return JSON.parse(sessionStorage.getItem(ORG_AUTH_KEY)); }
  catch { return null; }
}

document.addEventListener("DOMContentLoaded", async () => {
  // --- Dark / Light Mode Toggle ---
  const themeToggle = document.getElementById("theme-toggle");

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    themeToggle.textContent = theme === "light" ? "🌙 Dark" : "☀️ Light";
    themeToggle.setAttribute("aria-label", theme === "light" ? "Switch to dark mode" : "Switch to light mode");
  }

  applyTheme(localStorage.getItem(THEME_KEY) || "dark");
  themeToggle.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  // --- Load Events & Schedule from JSON ---
  try {
    const res = await fetch("data/events.json");
    const data = await res.json();
    EVENTS_DATA = data.events || [];
    SCHEDULE_DATA = data.schedule || { day1: [], day2: [] };
  } catch (err) {
    console.error("Failed to load data/events.json", err);
  }

  // --- Live Countdown Timer ---
  const targetDate = new Date("2026-12-18T09:00:00+05:30").getTime();

  function updateCountdown() {
    const diff = Math.max(0, targetDate - Date.now());
    document.getElementById("cd-days").textContent = String(Math.floor(diff / 86400000)).padStart(2, "0");
    document.getElementById("cd-hours").textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, "0");
    document.getElementById("cd-mins").textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, "0");
    document.getElementById("cd-secs").textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // --- DOM References ---
  const grid = document.getElementById("events-grid");
  const searchInput = document.getElementById("event-search");
  const pills = document.querySelectorAll(".pill");
  const modal = document.getElementById("event-modal");
  const closeModalBtn = document.getElementById("close-modal");
  const modalRegisterBtn = document.getElementById("modal-register-btn");
  const regEventSelect = document.getElementById("reg-event");
  const regSizeSelect = document.getElementById("reg-size");
  const membersContainer = document.getElementById("team-members-container");
  const orgEventFilter = document.getElementById("organizer-event-filter");

  function populateEventDropdowns() {
    EVENTS_DATA.forEach((ev) => {
      const opt = document.createElement("option");
      opt.value = ev.id;
      opt.textContent = `${ev.name} (${ev.teamSize})`;
      regEventSelect.appendChild(opt);

      const filterOpt = document.createElement("option");
      filterOpt.value = ev.id;
      filterOpt.textContent = ev.name;
      orgEventFilter.appendChild(filterOpt);
    });
  }

  function updateTeamSizeOptions(eventId) {
    const ev = EVENTS_DATA.find((item) => item.id === eventId);
    regSizeSelect.innerHTML = "";

    if (!ev) {
      regSizeSelect.disabled = true;
      regSizeSelect.innerHTML = `<option value="">Select an event first</option>`;
      renderMemberInputs(1);
      return;
    }

    regSizeSelect.disabled = false;
    for (let i = ev.minTeam; i <= ev.maxTeam; i++) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = i === 1 ? "1 Member (Solo)" : `${i} Members`;
      regSizeSelect.appendChild(opt);
    }
    renderMemberInputs(Number(regSizeSelect.value));
  }

  function renderMemberInputs(teamSize) {
    if (!teamSize || teamSize <= 1) {
      membersContainer.innerHTML = "";
      membersContainer.classList.add("hidden");
      return;
    }

    membersContainer.classList.remove("hidden");
    let html = `<p class="members-section-title">// ADDITIONAL TEAM MEMBERS (${teamSize - 1})</p>`;

    for (let i = 2; i <= teamSize; i++) {
      html += `
        <div class="member-row">
          <div class="form-group">
            <label for="member-name-${i}">Member ${i} Full Name *</label>
            <input type="text" id="member-name-${i}" class="input-control" placeholder="e.g., Rohan Verma" required />
            <span class="error-msg" id="err-member-name-${i}" aria-live="polite"></span>
          </div>
          <div class="form-group">
            <label for="member-detail-${i}">Member ${i} Email or College ID *</label>
            <input type="text" id="member-detail-${i}" class="input-control" placeholder="e.g., rohan@college.edu or USN" required />
            <span class="error-msg" id="err-member-detail-${i}" aria-live="polite"></span>
          </div>
        </div>
      `;
    }
    membersContainer.innerHTML = html;
  }

  regEventSelect.addEventListener("change", () => updateTeamSizeOptions(regEventSelect.value));
  regSizeSelect.addEventListener("change", () => renderMemberInputs(Number(regSizeSelect.value)));

  // --- Render Public Event Cards (1st / 2nd / 3rd Prizes, Zero Team Lists) ---
  function renderEvents() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = EVENTS_DATA.filter((ev) => {
      const matchesCat = activeCategory === "all" || ev.category === activeCategory;
      const matchesQuery =
        ev.name.toLowerCase().includes(query) ||
        ev.summary.toLowerCase().includes(query) ||
        ev.category.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<p class="muted">No events match "${query}". Try another keyword.</p>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (ev) => `
        <article class="event-card">
          <div>
            <span class="tag">${ev.category === "session" ? "Interactive Session" : ev.category}</span>
            <h3>${ev.name}</h3>
            <p class="muted">${ev.summary}</p>
          </div>
          <div>
            <div class="card-prizes" aria-label="Prize distribution">
              <div class="card-prize-item"><span>🥇 1st</span><strong>${ev.prizes.first}</strong></div>
              <div class="card-prize-item"><span>🥈 2nd</span><strong>${ev.prizes.second}</strong></div>
              <div class="card-prize-item"><span>🥉 3rd</span><strong>${ev.prizes.third}</strong></div>
            </div>
            <div class="card-stats">
              <span>Team Size: ${ev.teamSize}</span>
            </div>
            <button type="button" class="btn btn-outline" style="width:100%; margin-top:0.75rem;" data-open-id="${ev.id}">
              View Rules &amp; Details
            </button>
          </div>
        </article>
      `
      )
      .join("");
  }

  function openEventModal(eventId) {
    const ev = EVENTS_DATA.find((item) => item.id === eventId);
    if (!ev) return;

    document.getElementById("modal-category").textContent =
      ev.category === "session" ? "Interactive Session" : ev.category;
    document.getElementById("modal-title").textContent = ev.name;
    document.getElementById("modal-desc").textContent = ev.summary;
    document.getElementById("modal-team").textContent = ev.teamSize;
    document.getElementById("modal-contact").textContent = ev.contact;
    document.getElementById("modal-prize-1").textContent = ev.prizes.first;
    document.getElementById("modal-prize-2").textContent = ev.prizes.second;
    document.getElementById("modal-prize-3").textContent = ev.prizes.third;
    document.getElementById("modal-rules-list").innerHTML = ev.rules.map((r) => `<li>${r}</li>`).join("");

    modalRegisterBtn.dataset.eventId = ev.id;
    modal.showModal();
  }

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-id]");
    if (btn) openEventModal(btn.dataset.openId);
  });

  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      pills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeCategory = pill.dataset.category;
      renderEvents();
    });
  });

  searchInput.addEventListener("input", renderEvents);
  closeModalBtn.addEventListener("click", () => modal.close());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });

  modalRegisterBtn.addEventListener("click", () => {
    const selectedId = modalRegisterBtn.dataset.eventId;
    modal.close();
    document.getElementById("reg-confirmation").classList.add("hidden");
    document.getElementById("registration-form").classList.remove("hidden");
    if (selectedId) {
      regEventSelect.value = selectedId;
      updateTeamSizeOptions(selectedId);
    }
    document.getElementById("register").scrollIntoView({ behavior: "smooth" });
    document.getElementById("reg-team").focus();
  });

  // --- Schedule Tabs ---
  const scheduleList = document.getElementById("schedule-list");
  const tabBtns = document.querySelectorAll(".tab-btn");

  function renderSchedule() {
    const items = SCHEDULE_DATA[activeDay] || [];
    scheduleList.innerHTML = items
      .map(
        (item) => `
        <article class="schedule-item">
          <div class="schedule-time">${item.time}</div>
          <div>
            <h3>${item.title}</h3>
            <p class="schedule-venue">${item.venue}</p>
          </div>
          <div><span class="tag">${item.tag}</span></div>
        </article>
      `
      )
      .join("");
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      activeDay = btn.dataset.day;
      renderSchedule();
    });
  });

  // --- Public Registration Form Submission (Participants cannot see other teams) ---
  const regForm = document.getElementById("registration-form");
  const regSubmitBtn = document.getElementById("reg-submit-btn");
  const regConfirmation = document.getElementById("reg-confirmation");
  const receiptDetails = document.getElementById("receipt-details");
  const registerAnotherBtn = document.getElementById("register-another-btn");

  function setFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (!input || !err) return true;
    if (message) {
      input.setAttribute("aria-invalid", "true");
      err.textContent = message;
      return false;
    }
    input.removeAttribute("aria-invalid");
    err.textContent = "";
    return true;
  }

  regForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const eventId = regEventSelect.value.trim();
    const teamSize = Number(regSizeSelect.value);
    const teamName = document.getElementById("reg-team").value.trim();
    const leaderName = document.getElementById("reg-leader").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const phone = document.getElementById("reg-phone").value.trim();
    const college = document.getElementById("reg-college").value.trim();

    const vEvent = setFieldError("reg-event", "err-event", eventId ? "" : "Please select an event or session.");
    const vSize = setFieldError("reg-size", "err-size", teamSize >= 1 ? "" : "Select a valid team size.");
    const vTeam = setFieldError("reg-team", "err-team", teamName.length >= 2 ? "" : "Enter a team name (min 2 chars).");
    const vLeader = setFieldError("reg-leader", "err-leader", leaderName.length >= 2 ? "" : "Enter the leader's full name.");
    const vEmail = setFieldError("reg-email", "err-email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Enter a valid email address.");
    const vPhone = setFieldError("reg-phone", "err-phone", /^\d{10}$/.test(phone) ? "" : "Enter a valid 10-digit phone number.");
    const vCollege = setFieldError("reg-college", "err-college", college.length >= 3 ? "" : "Enter your college or institution name.");

    let vMembers = true;
    const members = [];
    for (let i = 2; i <= teamSize; i++) {
      const mName = document.getElementById(`member-name-${i}`).value.trim();
      const mDetail = document.getElementById(`member-detail-${i}`).value.trim();
      const okName = setFieldError(`member-name-${i}`, `err-member-name-${i}`, mName.length >= 2 ? "" : `Enter Member ${i} name.`);
      const okDetail = setFieldError(`member-detail-${i}`, `err-member-detail-${i}`, mDetail.length >= 3 ? "" : `Enter Member ${i} email or ID.`);
      if (!okName || !okDetail) vMembers = false;
      members.push({ name: mName, detail: mDetail });
    }

    if (!(vEvent && vSize && vTeam && vLeader && vEmail && vPhone && vCollege && vMembers)) return;

    const matchedEvent = EVENTS_DATA.find((ev) => ev.id === eventId);
    const entry = {
      passId: "RF26-" + Math.floor(1000 + Math.random() * 9000),
      eventId,
      eventName: matchedEvent ? matchedEvent.name : eventId,
      teamName,
      leaderName,
      email,
      phone,
      teamSize,
      members,
      college,
      timestamp: new Date().toLocaleString()
    };

    regSubmitBtn.disabled = true;
    regSubmitBtn.textContent = "Submitting...";

    saveLocalReg(entry);
    try {
      await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry)
      });
    } catch {}

    regSubmitBtn.disabled = false;
    regSubmitBtn.textContent = "Confirm Registration";

    const membersReceipt =
      members.length > 0
        ? `<div><strong>TEAMMATES:</strong> ${members.map((m) => `${m.name} (${m.detail})`).join(" | ")}</div>`
        : "";

    receiptDetails.innerHTML = `
      <div><strong>PASS ID:</strong> ${entry.passId}</div>
      <div><strong>EVENT:</strong> ${entry.eventName}</div>
      <div><strong>TEAM:</strong> ${entry.teamName} (${entry.teamSize} member${entry.teamSize > 1 ? "s" : ""})</div>
      <div><strong>LEADER:</strong> ${entry.leaderName} • ${entry.email}</div>
      ${membersReceipt}
      <div><strong>COLLEGE:</strong> ${entry.college}</div>
    `;

    regForm.reset();
    updateTeamSizeOptions("");
    regForm.classList.add("hidden");
    regConfirmation.classList.remove("hidden");

    if (getOrgSession()) await loadOrganizerData();
  });

  registerAnotherBtn.addEventListener("click", () => {
    regConfirmation.classList.add("hidden");
    regForm.classList.remove("hidden");
    regEventSelect.focus();
  });

  // --- Role-Based Organizer Login & Protected Dashboard ---
  const orgLoginNavBtn = document.getElementById("organizer-login-nav-btn");
  const orgLoginModal = document.getElementById("organizer-login-modal");
  const closeLoginModalBtn = document.getElementById("close-login-modal");
  const orgLoginForm = document.getElementById("organizer-login-form");
  const orgLoginError = document.getElementById("org-login-error");
  const orgDashboard = document.getElementById("organizer-dashboard");
  const orgSyncBadge = document.getElementById("org-sync-badge");
  const orgRoleLabel = document.getElementById("org-role-label");
  const orgTotalCount = document.getElementById("org-total-count");
  const orgEventCounts = document.getElementById("org-event-counts");
  const organizerTbody = document.getElementById("organizer-tbody");
  const refreshRegsBtn = document.getElementById("refresh-regs-btn");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const clearRegsBtn = document.getElementById("clear-regs-btn");
  const orgLogoutBtn = document.getElementById("organizer-logout-btn");

  const orgManageBox = document.getElementById("org-manage-box");
  const addOrgForm = document.getElementById("add-organizer-form");
  const addOrgMsg = document.getElementById("add-org-msg");
  const organizersListEl = document.getElementById("organizers-list");

  function renderOrganizersList() {
    const session = getOrgSession();
    if (!session || !session.isMaster) {
      organizersListEl.innerHTML = "";
      return;
    }

    const merged = [...getAllLocalOrganizers()];
    CLOUD_ORGANIZERS.forEach((co) => {
      if (!merged.some((m) => m.username === co.username)) {
        merged.push({ ...co, isMaster: false });
      }
    });

    organizersListEl.innerHTML = merged
      .map(
        (o) => `
        <span class="org-user-pill">
          👤 <strong>${o.name}</strong> (@${o.username})${
            o.isMaster
              ? " • Master"
              : ` <button type="button" class="remove-org-btn" data-remove-user="${o.username}" aria-label="Remove ${o.name}">&times;</button>`
          }
        </span>
      `
      )
      .join("");
  }

  organizersListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-user]");
    if (!btn) return;
    const session = getOrgSession();
    if (!session || !session.isMaster) return;

    const targetUser = btn.dataset.removeUser;
    removeLocalOrganizer(targetUser);
    CLOUD_ORGANIZERS = CLOUD_ORGANIZERS.filter((o) => o.username !== targetUser);
    renderOrganizersList();
  });

  async function loadOrganizerData() {
    const session = getOrgSession();
    if (!session) return;

    try {
      const res = await fetch("/api/registrations", {
        headers: {
          "x-organizer-user": session.username,
          "x-organizer-pass": session.password
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.mode === "cloud") {
          ORGANIZER_REGS = data.registrations || [];
          CLOUD_ORGANIZERS = data.organizers || [];
          orgSyncBadge.textContent = "// ORGANIZER DASHBOARD • LIVE CLOUD SYNC (ALL DEVICES)";
        } else {
          ORGANIZER_REGS = getLocalRegs();
          orgSyncBadge.textContent = "// ORGANIZER DASHBOARD • LOCAL STORAGE MODE";
        }
      } else {
        ORGANIZER_REGS = getLocalRegs();
        orgSyncBadge.textContent = "// ORGANIZER DASHBOARD • LOCAL STORAGE MODE";
      }
    } catch {
      ORGANIZER_REGS = getLocalRegs();
      orgSyncBadge.textContent = "// ORGANIZER DASHBOARD • LOCAL STORAGE MODE";
    }

    renderOrganizerDashboard();
    renderOrganizersList();
  }

  function getFilteredOrgRegs() {
    const filterVal = orgEventFilter.value;
    return filterVal === "all" ? ORGANIZER_REGS : ORGANIZER_REGS.filter((r) => r.eventId === filterVal);
  }

  function renderOrganizerDashboard() {
    const session = getOrgSession();
    if (!session) return;

    orgTotalCount.textContent = ORGANIZER_REGS.length;

    orgEventCounts.innerHTML = EVENTS_DATA.map((ev) => {
      const count = ORGANIZER_REGS.filter((r) => r.eventId === ev.id).length;
      return `<div class="org-event-chip"><span>${ev.name}</span><strong>${count}</strong></div>`;
    }).join("");

    const filtered = getFilteredOrgRegs();
    if (filtered.length === 0) {
      organizerTbody.innerHTML = `<tr><td colspan="6" class="muted">No teams registered for this filter yet.</td></tr>`;
      return;
    }

    organizerTbody.innerHTML = filtered
      .map((r) => {
        const extraMembers =
          r.members && r.members.length > 0
            ? `<br><small class="muted">+ ${r.members.map((m) => `${m.name} (${m.detail})`).join(", ")}</small>`
            : "";
        return `
        <tr>
          <td><strong>${r.passId}</strong></td>
          <td>${r.eventName}</td>
          <td>${r.teamName} (${r.teamSize})</td>
          <td>${r.leaderName}${extraMembers}</td>
          <td>${r.phone}</td>
          <td>${r.college}</td>
        </tr>
      `;
      })
      .join("");
  }

  function unlockOrganizerUI() {
    const session = getOrgSession();
    if (!session) return;

    orgDashboard.classList.remove("hidden");
    orgLoginNavBtn.textContent = "🔓 Organizer Portal";
    orgRoleLabel.textContent = `Signed in as ${session.name} (@${session.username}) • ${
      session.isMaster ? "Master Organizer (Full Access)" : "Event Coordinator (View & Export Only)"
    }`;

    // Strictly restrict Add Organizer & Clear All to Master Organizer only
    if (session.isMaster) {
      orgManageBox.classList.remove("hidden");
      clearRegsBtn.classList.remove("hidden");
    } else {
      orgManageBox.classList.add("hidden");
      clearRegsBtn.classList.add("hidden");
    }

    loadOrganizerData();
  }

  function lockOrganizerUI() {
    sessionStorage.removeItem(ORG_AUTH_KEY);
    ORGANIZER_REGS = [];
    CLOUD_ORGANIZERS = [];
    organizerTbody.innerHTML = "";
    orgEventCounts.innerHTML = "";
    organizersListEl.innerHTML = "";
    orgManageBox.classList.add("hidden");
    clearRegsBtn.classList.add("hidden");
    orgDashboard.classList.add("hidden");
    orgLoginNavBtn.textContent = "🔒 Organizer Login";
  }

  orgLoginNavBtn.addEventListener("click", () => {
    if (getOrgSession()) {
      orgDashboard.scrollIntoView({ behavior: "smooth" });
      loadOrganizerData();
    } else {
      orgLoginError.textContent = "";
      orgLoginModal.showModal();
    }
  });

  closeLoginModalBtn.addEventListener("click", () => orgLoginModal.close());
  orgLoginModal.addEventListener("click", (e) => { if (e.target === orgLoginModal) orgLoginModal.close(); });

  orgLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("org-username").value.trim();
    const password = document.getElementById("org-password").value;
    orgLoginError.textContent = "";

    let authResult = null;

    // 1. Check built-in Master Organizer & local coordinators
    const localMatch = getAllLocalOrganizers().find((o) => o.username === username && o.password === password);
    if (localMatch) {
      authResult = {
        username: localMatch.username,
        password: localMatch.password,
        name: localMatch.name,
        isMaster: Boolean(localMatch.isMaster)
      };
    } else {
      // 2. Check cloud-synced coordinators on /api/registrations
      try {
        const res = await fetch("/api/registrations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "login", username, password })
        });
        if (res.ok) {
          const data = await res.json();
          authResult = {
            username,
            password,
            name: data.name || username,
            isMaster: Boolean(data.isMaster)
          };
        }
      } catch {}
    }

    if (!authResult) {
      orgLoginError.textContent = "Access denied. Invalid organizer credentials.";
      return;
    }

    sessionStorage.setItem(ORG_AUTH_KEY, JSON.stringify(authResult));
    orgLoginForm.reset();
    orgLoginModal.close();
    unlockOrganizerUI();
    orgDashboard.scrollIntoView({ behavior: "smooth" });
  });

  // Master Organizer Only: Add New Coordinator
  addOrgForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const session = getOrgSession();
    if (!session || !session.isMaster) return;

    const name = document.getElementById("new-org-name").value.trim();
    const username = document.getElementById("new-org-user").value.trim();
    const password = document.getElementById("new-org-pass").value.trim();

    if (name.length < 2 || username.length < 3 || password.length < 4) {
      addOrgMsg.style.color = "var(--danger)";
      addOrgMsg.textContent = "Enter valid Name (2+ chars), Username (3+ chars), and Password (4+ chars).";
      return;
    }

    const exists = getAllLocalOrganizers().some((o) => o.username.toLowerCase() === username.toLowerCase()) ||
      CLOUD_ORGANIZERS.some((o) => o.username.toLowerCase() === username.toLowerCase());
    if (exists) {
      addOrgMsg.style.color = "var(--danger)";
      addOrgMsg.textContent = `Username "@${username}" already exists.`;
      return;
    }

    const newOrg = { name, username, password, isMaster: false };
    saveLocalOrganizer(newOrg);

    try {
      await fetch("/api/registrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organizer-user": session.username,
          "x-organizer-pass": session.password
        },
        body: JSON.stringify({ action: "add_organizer", name, username, password })
      });
    } catch {}

    addOrgForm.reset();
    addOrgMsg.style.color = "var(--highlight)";
    addOrgMsg.textContent = `✓ Added coordinator "${name}" (@${username}). They can now log in (view-only access).`;
    await loadOrganizerData();
  });

  orgLogoutBtn.addEventListener("click", lockOrganizerUI);
  orgEventFilter.addEventListener("change", renderOrganizerDashboard);
  refreshRegsBtn.addEventListener("click", loadOrganizerData);

  exportCsvBtn.addEventListener("click", () => {
    const session = getOrgSession();
    if (!session) return;
    const regs = getFilteredOrgRegs();
    if (regs.length === 0) return;

    const headers = ["PassID", "Event", "TeamName", "TeamSize", "Leader", "AdditionalMembers", "Email", "Phone", "College", "Timestamp"];
    const rows = regs.map((r) => {
      const memberStr = (r.members || []).map((m) => `${m.name} (${m.detail})`).join("; ");
      return [r.passId, r.eventName, r.teamName, r.teamSize, r.leaderName, memberStr, r.email, r.phone, r.college, r.timestamp]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "robofiesta_2026_registrations.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  clearRegsBtn.addEventListener("click", async () => {
    const session = getOrgSession();
    if (!session || !session.isMaster) return;

    localStorage.removeItem(STORAGE_KEY);
    try {
      await fetch("/api/registrations", {
        method: "DELETE",
        headers: {
          "x-organizer-user": session.username,
          "x-organizer-pass": session.password
        }
      });
    } catch {}
    await loadOrganizerData();
  });

  populateEventDropdowns();
  renderEvents();
  renderSchedule();
  if (getOrgSession()) unlockOrganizerUI();
});