const EVENTS_DATA = [
  {
    id: "robowars",
    name: "RoboWars 15kg",
    category: "combat",
    summary: "High-impact combat robotics inside a reinforced polycarbonate arena.",
    teamSize: "2–4 Members",
    prize: "[PLACEHOLDER: ₹25,000]",
    contact: "[PLACEHOLDER: Aarav • +91-90000-00001]",
    rules: [
      "Maximum bot weight is 15 kg including battery and weapons.",
      "No flame, liquid, or EMP weapons permitted.",
      "Matches last 3 minutes; knockout or judge points decide the winner."
    ]
  },
  {
    id: "line-follower",
    name: "HyperLine Autonomous",
    category: "autonomous",
    summary: "High-speed PID line-following bots navigating sharp loops and checkpoints.",
    teamSize: "1–3 Members",
    prize: "[PLACEHOLDER: ₹12,000]",
    contact: "[PLACEHOLDER: Diya • +91-90000-00002]",
    rules: [
      "Bot must be fully autonomous with zero remote control.",
      "Maximum footprint: 25 cm x 25 cm.",
      "Fastest valid lap across 2 runs wins."
    ]
  },
  {
    id: "robosoccer",
    name: "RoboSoccer 2v2",
    category: "combat",
    summary: "Fast-paced wireless bot football with custom kickers and tactical teamwork.",
    teamSize: "2–4 Members",
    prize: "[PLACEHOLDER: ₹15,000]",
    contact: "[PLACEHOLDER: Rohan • +91-90000-00003]",
    rules: [
      "Two wireless bots per team; max weight 3 kg per bot.",
      "Standard 5-minute halves with golden-goal tiebreaker.",
      "Deliberate arena damage results in immediate disqualification."
    ]
  },
  {
    id: "micromouse",
    name: "MazeRunner AI",
    category: "autonomous",
    summary: "Autonomous micromouse bots mapping and solving an unknown 16x16 maze.",
    teamSize: "1–2 Members",
    prize: "[PLACEHOLDER: ₹14,000]",
    contact: "[PLACEHOLDER: Sneha • +91-90000-00004]",
    rules: [
      "Bots get 7 minutes total for exploration and speed runs.",
      "Must stay within maze cell walls without climbing.",
      "Shortest run from start cell to center goal wins."
    ]
  },
  {
    id: "drone-sprint",
    name: "FPV Drone Sprint",
    category: "aerial",
    summary: "Precision obstacle-course racing for micro quadcopters in the netted dome.",
    teamSize: "1–2 Members",
    prize: "[PLACEHOLDER: ₹18,000]",
    contact: "[PLACEHOLDER: Vikram • +91-90000-00005]",
    rules: [
      "Propeller guards are mandatory for all drones.",
      "Max frame size: 5-inch class; 2.4GHz/5.8GHz bands only.",
      "Pilot must complete 3 clean laps through all illuminated gates."
    ]
  },
  {
    id: "cad-clash",
    name: "CAD Bot Design Sprint",
    category: "aerial",
    summary: "On-the-spot 3D mechanical assembly challenge for a mystery robotics problem.",
    teamSize: "1–2 Members",
    prize: "[PLACEHOLDER: ₹10,000]",
    contact: "[PLACEHOLDER: Meera • +91-90000-00006]",
    rules: [
      "Problem statement revealed at the start of the 2-hour round.",
      "Any CAD tool allowed (Fusion 360, SolidWorks, Onshape).",
      "Judged on mechanical feasibility, weight optimization, and pitch."
    ]
  }
];

let activeCategory = "all";

document.addEventListener("DOMContentLoaded", () => {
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
            <span class="tag">${ev.category}</span>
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

    document.getElementById("modal-category").textContent = ev.category;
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

  renderEvents();
});