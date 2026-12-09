let EVENTS_DATA = [];
let SCHEDULE_DATA = { day1: [], day2: [] };
let activeCategory = "all";
let activeDay = "day1";

document.addEventListener("DOMContentLoaded", async () => {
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
            <div class="card-stats">
              <span>${ev.teamSize}</span>
              <strong>${ev.prize}</strong>
            </div>
            <button type="button" class="btn btn-outline" style="width:100%; margin-top:0.85rem;" data-open-id="${ev.id}">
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
    document.getElementById("modal-prize").textContent = ev.prize;
    document.getElementById("modal-contact").textContent = ev.contact;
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
    modal.close();
    document.getElementById("register").scrollIntoView({ behavior: "smooth" });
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

  renderEvents();
  renderSchedule();
});