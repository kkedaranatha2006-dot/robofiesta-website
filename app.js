let EVENTS_DATA = [];
let SCHEDULE_DATA = { day1: [], day2: [] };
let activeCategory = "all";
let activeDay = "day1";

const STORAGE_KEY = "robofiesta_2026_registrations";
const THEME_KEY = "robofiesta_2026_theme";

function getSavedRegistrations() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRegistration(entry) {
  const list = getSavedRegistrations();
  list.unshift(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  return list;
}

function getEventRegCount(eventId) {
  return getSavedRegistrations().filter((r) => r.eventId === eventId).length;
}

document.addEventListener("DOMContentLoaded", async () => {
  // --- Dark / Light Mode Toggle (Bonus) ---
  const themeToggle = document.getElementById("theme-toggle");

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    if (theme === "light") {
      themeToggle.textContent = "🌙 Dark";
      themeToggle.setAttribute("aria-label", "Switch to dark mode");
    } else {
      themeToggle.textContent = "☀️ Light";
      themeToggle.setAttribute("aria-label", "Switch to light mode");
    }
  }

  applyTheme(localStorage.getItem(THEME_KEY) || "dark");

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // --- Load Events, Interactive Sessions & Schedule from JSON ---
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
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    document.getElementById("cd-days").textContent = String(days).padStart(2, "0");
    document.getElementById("cd-hours").textContent = String(hours).padStart(2, "0");
    document.getElementById("cd-mins").textContent = String(mins).padStart(2, "0");
    document.getElementById("cd-secs").textContent = String(secs).padStart(2, "0");
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // --- Events & Interactive Sessions Grid ---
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

  // Dynamically match Team Size options to selected event's minTeam..maxTeam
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

  // Dynamically render inputs for Member 2..N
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
            <input type="text" id="member-name-${i}" class="input-control member-name-input" placeholder="e.g., Rohan Verma" required />
            <span class="error-msg" id="err-member-name-${i}" aria-live="polite"></span>
          </div>
          <div class="form-group">
            <label for="member-detail-${i}">Member ${i} Email or College ID *</label>
            <input type="text" id="member-detail-${i}" class="input-control member-detail-input" placeholder="e.g., rohan@college.edu or USN" required />
            <span class="error-msg" id="err-member-detail-${i}" aria-live="polite"></span>
          </div>
        </div>
      `;
    }

    membersContainer.innerHTML = html;
  }

  regEventSelect.addEventListener("change", () => updateTeamSizeOptions(regEventSelect.value));
  regSizeSelect.addEventListener("change", () => renderMemberInputs(Number(regSizeSelect.value)));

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
      .map((ev) => {
        const regCount = getEventRegCount(ev.id);
        return `
        <article class="event-card">
          <div>
            <div class="card-top-row">
              <span class="tag">${ev.category === "session" ? "Interactive Session" : ev.category}</span>
              <span class="reg-count-pill">Teams: ${regCount}</span>
            </div>
            <h3>${ev.name}</h3>
            <p class="muted">${ev.summary}</p>
          </div>
          <div>
            <div class="card-stats">
              <span>${ev.teamSize}</span>
              <strong>${ev.prize}</strong>
            </div>
            <button type="button" class="btn btn-outline" style="width:100%; margin-top:0.85rem;" data-open-id="${ev.id}">
              View Rules &amp; Prizes
            </button>
          </div>
        </article>
      `;
      })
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
    document.getElementById("modal-reg-count").textContent = `${getEventRegCount(ev.id)} Team(s)`;
    document.getElementById("modal-contact").textContent = ev.contact;

    document.getElementById("modal-prize-1").textContent = ev.prizes?.first || ev.prize;
    document.getElementById("modal-prize-2").textContent = ev.prizes?.second || "[PLACEHOLDER: TBA]";
    document.getElementById("modal-prize-3").textContent = ev.prizes?.third || "[PLACEHOLDER: TBA]";

    document.getElementById("modal-rules-list").innerHTML = ev.rules
      .map((rule) => `<li>${rule}</li>`)
      .join("");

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

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
  });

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
          <div>
            <span class="tag">${item.tag}</span>
          </div>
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

  // --- Registration Form Validation & Organizer View ---
  const regForm = document.getElementById("registration-form");
  const regConfirmation = document.getElementById("reg-confirmation");
  const receiptDetails = document.getElementById("receipt-details");
  const registerAnotherBtn = document.getElementById("register-another-btn");
  const toggleOrganizerBtn = document.getElementById("toggle-organizer-btn");
  const organizerPanel = document.getElementById("organizer-panel");
  const organizerTbody = document.getElementById("organizer-tbody");
  const regCountEl = document.getElementById("reg-count");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const clearRegsBtn = document.getElementById("clear-regs-btn");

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

  function getFilteredRegistrations() {
    const allRegs = getSavedRegistrations();
    const filterVal = orgEventFilter.value;
    if (filterVal === "all") return allRegs;
    return allRegs.filter((r) => r.eventId === filterVal);
  }

  function renderOrganizerTable() {
    const allRegs = getSavedRegistrations();
    const filteredRegs = getFilteredRegistrations();
    regCountEl.textContent = allRegs.length;

    if (filteredRegs.length === 0) {
      organizerTbody.innerHTML = `<tr><td colspan="6" class="muted">No registrations found for this filter.</td></tr>`;
      return;
    }

    organizerTbody.innerHTML = filteredRegs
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

  orgEventFilter.addEventListener("change", renderOrganizerTable);

  regForm.addEventListener("submit", (e) => {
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
    const vEmail = setFieldError(
      "reg-email",
      "err-email",
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Enter a valid email address."
    );
    const vPhone = setFieldError(
      "reg-phone",
      "err-phone",
      /^\d{10}$/.test(phone) ? "" : "Enter a valid 10-digit phone number."
    );
    const vCollege = setFieldError(
      "reg-college",
      "err-college",
      college.length >= 3 ? "" : "Enter your college or institution name."
    );

    // Validate dynamic additional members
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
    const passId = "RF26-" + Math.floor(1000 + Math.random() * 9000);
    const entry = {
      passId,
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

    saveRegistration(entry);
    renderOrganizerTable();
    renderEvents();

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
  });

  registerAnotherBtn.addEventListener("click", () => {
    regConfirmation.classList.add("hidden");
    regForm.classList.remove("hidden");
    regEventSelect.focus();
  });

  toggleOrganizerBtn.addEventListener("click", () => {
    organizerPanel.classList.toggle("hidden");
    renderOrganizerTable();
  });

  exportCsvBtn.addEventListener("click", () => {
    const regs = getFilteredRegistrations();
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

  clearRegsBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    renderOrganizerTable();
    renderEvents();
  });

  populateEventDropdowns();
  renderEvents();
  renderSchedule();
  renderOrganizerTable();
});