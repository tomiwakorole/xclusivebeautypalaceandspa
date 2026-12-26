(() => {
  const login = document.querySelector("[data-login]");
  const setup = document.querySelector("[data-setup]");
  const setupForm = document.querySelector("[data-setup-form]");
  const setupError = document.querySelector("[data-setup-error]");
  const panel = document.querySelector("[data-admin]");
  const loginForm = document.querySelector("[data-login-form]");
  const loginError = document.querySelector("[data-login-error]");
  const dateInput = document.querySelector("#admin-date");
  const list = document.querySelector("[data-booking-list]");
  const title = document.querySelector("[data-admin-title]");
  const adminError = document.querySelector("[data-admin-error]");

  function prettyDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  function prettyTime(t) {
    const [h, m] = t.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h >= 12 ? "pm" : "am"}`;
  }

  function todayISO() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function showLogin() {
    login.hidden = false;
    setup.hidden = true;
    panel.hidden = true;
  }

  function showPanel() {
    login.hidden = true;
    setup.hidden = true;
    panel.hidden = false;
    if (!dateInput.value) dateInput.value = todayISO();
    load();
  }

  async function load() {
    adminError.hidden = true;
    const date = dateInput.value || todayISO();
    title.textContent = date === todayISO() ? `Today, ${prettyDate(date).split(",")[1]}` : prettyDate(date);
    list.innerHTML = '<p class="admin-empty">Loading bookings…</p>';
    try {
      const res = await fetch(`/api/admin/bookings?date=${date}`);
      if (res.status === 401) return showLogin();
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load bookings.");
      render(data.bookings);
    } catch (error) {
      adminError.textContent = error.message;
      adminError.hidden = false;
      list.innerHTML = "";
    }
  }

  function render(bookings) {
    document.querySelector("[data-count-total]").textContent = bookings.length;
    document.querySelector("[data-count-confirmed]").textContent =
      bookings.filter((b) => b.status === "confirmed").length;
    document.querySelector("[data-count-pending]").textContent =
      bookings.filter((b) => b.status === "pending").length;

    if (!bookings.length) {
      list.innerHTML =
        '<div class="admin-empty">No bookings for this date yet. Change the date to look at another day.</div>';
      return;
    }

    list.innerHTML = bookings
      .map((b) => {
        const waNumber = b.phone.replace(/[^\d]/g, "").replace(/^0/, "234");
        return `
        <article class="booking-row" data-booking="${b.id}">
          <div class="booking-time">${prettyTime(b.time)}<span>${b.service_name}</span></div>
          <div class="booking-body">
            <h3>${escapeHtml(b.name)}</h3>
            <p class="meta">
              <a href="tel:${escapeHtml(b.phone)}">${escapeHtml(b.phone)}</a> ·
              ${b.email ? `<a href="mailto:${escapeHtml(b.email)}">${escapeHtml(b.email)}</a>` : "No email given"}
            </p>
            <p class="meta">Ref ${escapeHtml(b.reference)}</p>
            ${b.notes ? `<p class="notes">${escapeHtml(b.notes)}</p>` : ""}
          </div>
          <div class="booking-side">
            <span class="status-pill ${b.status}">${b.status}</span>
            <a class="btn btn-outline" href="https://wa.me/${waNumber}" target="_blank" rel="noopener">WhatsApp</a>
            ${
              b.status !== "confirmed"
                ? `<button class="btn btn-primary" type="button" data-status="confirmed" data-id="${b.id}">Confirm</button>`
                : ""
            }
            ${
              b.status !== "cancelled"
                ? `<button class="btn btn-quiet" type="button" data-status="cancelled" data-id="${b.id}">Cancel</button>`
                : `<button class="btn btn-quiet" type="button" data-status="pending" data-id="${b.id}">Restore</button>`
            }
          </div>
        </article>`;
      })
      .join("");

    list.querySelectorAll("[data-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          const res = await fetch("/api/admin/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: Number(btn.dataset.id), status: btn.dataset.status }),
          });
          if (res.status === 401) return showLogin();
          if (!res.ok) throw new Error((await res.json()).error || "Could not update.");
          load();
        } catch (error) {
          adminError.textContent = error.message;
          adminError.hidden = false;
          btn.disabled = false;
        }
      });
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";
    const passcode = new FormData(loginForm).get("passcode");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        loginError.textContent = data.error || "Sign in failed.";
        return;
      }
      loginForm.reset();
      showPanel();
    } catch {
      loginError.textContent = "Could not reach the server. Try again.";
    }
  });

  setupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setupError.textContent = "";
    const data = new FormData(setupForm);
    const passcode = String(data.get("passcode") || "");
    if (passcode !== String(data.get("confirm") || "")) {
      setupError.textContent = "The two passcodes do not match.";
      return;
    }
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setupError.textContent = payload.error || "Could not save the passcode.";
        return;
      }
      setupForm.reset();
      showPanel();
    } catch {
      setupError.textContent = "Could not reach the server. Try again.";
    }
  });

  document.querySelector("[data-logout]").addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    showLogin();
  });

  document.querySelector("[data-today]").addEventListener("click", () => {
    dateInput.value = todayISO();
    load();
  });

  dateInput.addEventListener("change", load);

  fetch("/api/admin/session")
    .then((r) => r.json())
    .then((d) => {
      if (d.signedIn) return showPanel();
      if (d.setupRequired) {
        login.hidden = true;
        panel.hidden = true;
        setup.hidden = false;
        return;
      }
      showLogin();
    })
    .catch(showLogin);
})();
