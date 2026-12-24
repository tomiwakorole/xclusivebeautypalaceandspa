(() => {
  const app = document.querySelector("#booking-app");
  const panelEls = [...document.querySelectorAll("[data-panel]")];
  const indicatorEls = [...document.querySelectorAll("[data-step-indicator]")];
  const serviceForm = document.querySelector("[data-service-form]");
  const calendarEl = document.querySelector("[data-calendar]");
  const monthLabel = document.querySelector("[data-month-label]");
  const timesEl = document.querySelector("[data-times]");
  const timeHint = document.querySelector("[data-time-hint]");
  const summaryEl = document.querySelector("[data-summary]");
  const detailsForm = document.querySelector("[data-details-form]");
  const formError = document.querySelector("[data-form-error]");
  const submitBtn = document.querySelector("[data-submit]");
  const reviewEl = document.querySelector("[data-review]");
  const confirmWhatsapp = document.querySelector("[data-confirm-whatsapp]");

  const state = {
    services: [],
    config: null,
    service: null,
    date: "",
    time: "",
    month: "",
    days: new Map(),
    step: 1,
    details: { name: "", phone: "", notes: "" },
  };

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  function naira(n) {
    return "₦" + Number(n).toLocaleString("en-NG");
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function todayISO() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function isoOf(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function prettyDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
      weekday: "short",
      timeZone: "UTC",
    });
    return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
  }

  function prettyTime(t) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h >= 12 ? "pm" : "am"}`;
  }

  function show(step) {
    state.step = step;
    panelEls.forEach((p) => {
      const active = Number(p.dataset.panel) === step;
      p.classList.toggle("active", active);
      p.hidden = !active;
    });
    indicatorEls.forEach((el) => {
      const n = Number(el.dataset.stepIndicator);
      el.classList.toggle("active", n === step);
      el.classList.toggle("done", n < step);
    });
    if (step === 4) renderReview();
    document.querySelector(".steps").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function renderSummary() {
    if (!state.service) {
      summaryEl.innerHTML = '<div class="summary-empty">Nothing chosen yet. Start with a service.</div>';
      return;
    }
    const rows = [
      ["Service", state.service.name],
      ["Duration", `${state.service.duration} minutes`],
      ["Date", state.date ? prettyDate(state.date) : "Not chosen"],
      ["Time", state.time ? prettyTime(state.time) : "Not chosen"],
    ];
    summaryEl.innerHTML =
      rows
        .map(
          ([k, v]) =>
            `<div class="summary-row"><dt>${k}</dt><dd${v === "Not chosen" ? ' class="muted"' : ""}>${escapeHtml(v)}</dd></div>`,
        )
        .join("") +
      `<div class="summary-total"><span>From</span><strong>${escapeHtml(state.service.priceNote ? state.service.priceNote + " " : "")}${naira(
        state.service.price,
      )}</strong></div>`;
  }

  function renderServices() {
    serviceForm.innerHTML = state.services
      .map(
        (s) => `
        <label class="service-option" for="svc-${escapeHtml(s.id)}">
          <input type="radio" id="svc-${escapeHtml(s.id)}" name="service" value="${escapeHtml(s.id)}">
          <img src="${escapeHtml(s.image)}" alt="" width="58" height="58">
          <span>
            <span class="opt-name">${escapeHtml(s.name)}</span>
            <span class="opt-meta">${s.duration} minutes</span>
          </span>
          <span class="opt-price">${escapeHtml(s.priceNote ? s.priceNote + " " : "")}${naira(s.price)}</span>
          <span class="check" aria-hidden="true">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width: 12px; height: 12px;"><path d="m5 12 5 5L20 7"/></svg>
          </span>
        </label>`,
      )
      .join("");

    serviceForm.addEventListener("change", (event) => {
      if (event.target.name !== "service") return;
      state.service = state.services.find((s) => s.id === event.target.value) || null;
      state.date = "";
      state.time = "";
      document.querySelector("[data-continue-service]").disabled = !state.service;
      document.querySelector("[data-continue-datetime]").disabled = true;
      timeHint.textContent = "Choose a date above to see the day’s slots.";
      timesEl.innerHTML = "";
      renderSummary();
    });
  }

  async function loadMonth(month) {
    state.month = month;
    monthLabel.textContent = `${MONTHS[Number(month.split("-")[1]) - 1]} ${month.split("-")[0]}`;
    try {
      const res = await fetch(`/api/availability/month?month=${month}`);
      const data = await res.json();
      state.days = new Map((data.days || []).map((d) => [d.date, d]));
      renderCalendar();
    } catch {
      calendarEl.innerHTML = '<p class="empty-note">The calendar could not load. Check your connection and try again.</p>';
    }
  }

  function renderCalendar() {
    const [y, m] = state.month.split("-").map(Number);
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const today = todayISO();
    const nowMonth = today.slice(0, 7);
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + (state.config?.bookingWindowDays || 90));
    const maxMonth = maxDate.toISOString().slice(0, 7);

    let html = DOW.map((d) => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join("");
    for (let i = 0; i < firstDow; i++) html += '<span class="cal-day other" aria-hidden="true"></span>';

    for (let day = 1; day <= new Date(Date.UTC(y, m, 0)).getUTCDate(); day++) {
      const iso = isoOf(y, m - 1, day);
      const info = state.days.get(iso);
      const isPast = iso < today;
      const isClosed = info ? info.closed : false;
      const noSlots = info ? info.available === 0 : false;
      const disabled = isPast || isClosed || noSlots || !info;
      const classes = [
        "cal-day",
        iso === today ? "today" : "",
        isClosed ? "closed" : "",
        state.date === iso ? "selected" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const label = `${prettyDate(iso)}${isClosed ? ", closed" : noSlots && !isPast ? ", fully booked" : ""}`;
      html += `<button class="${classes}" type="button" data-date="${iso}" ${
        disabled ? "disabled" : ""
      } aria-label="${label}" ${state.date === iso ? 'aria-pressed="true"' : 'aria-pressed="false"'} aria-disabled="${disabled}">${day}${
        !disabled ? '<span class="avail-dot" aria-hidden="true"></span>' : ""
      }</button>`;
    }

    calendarEl.innerHTML = html;
    const prev = document.querySelector("[data-cal-prev]");
    const next = document.querySelector("[data-cal-next]");
    prev.disabled = state.month <= nowMonth;
    next.disabled = state.month >= maxMonth;

    calendarEl.querySelectorAll("[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => selectDate(btn.dataset.date));
    });
  }

  async function selectDate(date) {
    state.date = date;
    state.time = "";
    document.querySelector("[data-continue-datetime]").disabled = true;
    renderCalendar();
    renderSummary();
    timeHint.textContent = "Loading times…";
    timesEl.innerHTML = "";
    try {
      const res = await fetch(`/api/availability?date=${date}&service=${state.service.id}`);
      const data = await res.json();
      if (data.closed) {
        timeHint.textContent = data.reason;
        return;
      }
      const open = data.slots.filter((s) => s.available);
      if (!open.length) {
        timeHint.textContent = "Every slot on this day is taken. Please choose another date.";
        return;
      }
      timeHint.textContent = `${open.length} slot${open.length === 1 ? "" : "s"} open on ${prettyDate(date)}. All times are West Africa Time.`;
      timesEl.innerHTML = data.slots
        .map(
          (s) =>
            `<button class="time-slot" type="button" data-time="${s.time}" ${
              s.available ? "" : "disabled"
            } aria-pressed="false">${prettyTime(s.time)}</button>`,
        )
        .join("");
      timesEl.querySelectorAll("[data-time]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.time = btn.dataset.time;
          timesEl.querySelectorAll("[data-time]").forEach((b) => {
            b.classList.toggle("selected", b.dataset.time === state.time);
            b.setAttribute("aria-pressed", String(b.dataset.time === state.time));
          });
          document.querySelector("[data-continue-datetime]").disabled = false;
          renderSummary();
        });
      });
    } catch {
      timeHint.textContent = "Times could not load. Check your connection and choose the date again.";
    }
  }

  function validateDetails() {
    const data = Object.fromEntries(new FormData(detailsForm).entries());
    const errors = {};
    if (!data.name || data.name.trim().length < 2) errors.name = "Enter your full name.";
    if (!/^[+()\d\s-]{7,20}$/.test((data.phone || "").trim()))
      errors.phone = "Enter a phone number we can reach you on.";
    ["name", "phone"].forEach((key) => {
      const field = detailsForm.querySelector(`[data-field="${key}"]`);
      const errorEl = detailsForm.querySelector(`[data-error-for="${key}"]`);
      field.classList.toggle("invalid", Boolean(errors[key]));
      errorEl.textContent = errors[key] || "";
    });
    return { data, errors };
  }

  detailsForm.addEventListener("input", (event) => {
    const key = event.target.name;
    if (!key) return;
    const field = detailsForm.querySelector(`[data-field="${key}"]`);
    const errorEl = detailsForm.querySelector(`[data-error-for="${key}"]`);
    if (field) field.classList.remove("invalid");
    if (errorEl) errorEl.textContent = "";
    formError.hidden = true;
  });

  detailsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const { data, errors } = validateDetails();
    if (Object.keys(errors).length) {
      const first = Object.keys(errors)[0];
      detailsForm.querySelector(`[name="${first}"]`).focus();
      return;
    }
    state.details = {
      name: String(data.name || "").trim(),
      phone: String(data.phone || "").trim(),
      notes: String(data.notes || "").trim(),
    };
    show(4);
  });

  function bookingMessage() {
    return [
      "Hello Xclusive Beauty Palace and Spa, I would like to book an appointment.",
      "",
      `Service: ${state.service.name}`,
      `Date: ${prettyDate(state.date)}`,
      `Time: ${prettyTime(state.time)} WAT`,
      `Name: ${state.details.name}`,
      `Phone: ${state.details.phone}`,
      state.details.notes ? `Notes: ${state.details.notes}` : "",
      "",
      "Please confirm my appointment. Thank you.",
    ]
      .filter((line, index, lines) => line !== "" || (index > 0 && lines[index - 1] !== ""))
      .join("\n");
  }

  function renderReview() {
    const rows = [
      ["Service", state.service.name],
      ["Duration", `${state.service.duration} minutes`],
      ["Date", prettyDate(state.date)],
      ["Time", `${prettyTime(state.time)} WAT`],
      ["Name", state.details.name],
      ["Phone", state.details.phone],
      ...(state.details.notes ? [["Notes", state.details.notes]] : []),
    ];
    reviewEl.innerHTML =
      rows
        .map(
          ([k, v]) =>
            `<div class="summary-row"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`,
        )
        .join("") +
      `<div class="summary-total"><span>From</span><strong>${escapeHtml(state.service.priceNote ? state.service.priceNote + " " : "")}${naira(
        state.service.price,
      )}</strong></div>`;
    confirmWhatsapp.href = `https://wa.me/${state.config.whatsapp}?text=${encodeURIComponent(bookingMessage())}`;
  }

  document.querySelectorAll("[data-next]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.next);
      if (target === 2 && !state.service) return;
      if (target === 3 && (!state.date || !state.time)) return;
      if (target === 2) {
        const today = todayISO();
        loadMonth(today.slice(0, 7));
      }
      show(target);
    });
  });

  document.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => show(Number(btn.dataset.back)));
  });

  document.querySelector("[data-cal-prev]").addEventListener("click", () => {
    const [y, m] = state.month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    loadMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  });

  document.querySelector("[data-cal-next]").addEventListener("click", () => {
    const [y, m] = state.month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m, 1));
    loadMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  });

  async function init() {
    try {
      const res = await fetch("/api/services");
      const data = await res.json();
      state.services = data.services;
      state.config = data.config;
      window.XBP.applyConfig(data.config);
      const preselect = new URLSearchParams(location.search).get("service");
      renderServices();
      app.hidden = false;
      if (preselect && state.services.some((s) => s.id === preselect)) {
        const input = document.querySelector(`#svc-${preselect}`);
        if (input) {
          input.checked = true;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      loadMonth(todayISO().slice(0, 7));
    } catch {
      app.innerHTML =
        '<p class="empty-note">The booking form could not load. Please refresh, or message us on WhatsApp to book.</p>';
      app.hidden = false;
    }
  }

  init();
})();
