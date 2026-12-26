const ICONS = {
  arrow: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  clock: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  whatsapp:
    '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.4 15.16L2.2 21.8l4.76-1.4A9.9 9.9 0 1 0 12.04 2Zm0 1.7a8.2 8.2 0 1 1-4.2 15.25l-.3-.18-2.82.83.85-2.75-.2-.31A8.2 8.2 0 0 1 12.04 3.7Zm-3.7 3.9c-.18 0-.47.07-.72.34-.25.27-.95.93-.95 2.27 0 1.34.97 2.63 1.1 2.81.14.18 1.9 3.03 4.68 4.13 2.3.91 2.77.73 3.27.68.5-.04 1.62-.66 1.85-1.3.23-.64.23-1.18.16-1.3-.07-.11-.25-.18-.52-.31-.27-.14-1.62-.8-1.87-.89-.25-.09-.43-.14-.61.14-.18.27-.7.88-.86 1.06-.16.18-.32.2-.59.07-.27-.14-1.15-.43-2.2-1.36-.81-.72-1.36-1.61-1.52-1.88-.16-.27-.02-.42.12-.55.12-.12.27-.32.41-.48.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.48-.07-.13-.6-1.48-.83-2.02-.22-.53-.44-.46-.61-.47h-.5Z"/></svg>',
  instagram:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
  tiktok:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3c.3 2.1 1.6 3.6 3.7 3.8v2.6c-1.4.1-2.7-.3-3.8-1v5.9c0 3.3-2.4 5.7-5.6 5.7A5.5 5.5 0 0 1 5.3 14c0-3.1 2.4-5.5 5.6-5.4v2.7c-.4-.1-.8-.2-1.2-.2-1.6 0-2.8 1.2-2.8 2.9 0 1.6 1.2 2.8 2.8 2.8 1.7 0 2.9-1.2 2.9-3V3h3.9Z"/></svg>',
  facebook:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.6V13h2.7v8h3.2Z"/></svg>',
  pin: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  phone:
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 4h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check:
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
};

const NAV = [
  ["/", "Home"],
  ["/services", "Services"],
  ["/book", "Book"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

function currentPath() {
  const p = location.pathname.replace(/\/$/, "") || "/";
  return p.replace(/\.html$/, "") || "/";
}

function header() {
  const path = currentPath();
  const links = NAV.map(
    ([href, label]) =>
      `<a href="${href}"${path === href ? ' aria-current="page"' : ""}>${label}</a>`,
  ).join("");
  return `
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="topbar">
    <div class="wrap topbar-inner">
      <span class="topbar-address">${ICONS.pin}<span data-address>Onireke Adigbe, beside Double Crown Event Center, Abeokuta, Ogun State</span></span>
      <span class="topbar-contact">
        <a href="tel:+2348128531743" data-phone-link data-phone-text>0812 853 1743</a>
        <span class="topbar-dot" aria-hidden="true"></span>
        <a href="#" data-whatsapp-link target="_blank" rel="noopener">Chat on WhatsApp</a>
      </span>
    </div>
  </div>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/" aria-label="Xclusive Beauty Palace and Spa, home">
        <img class="brand-mark" src="/logo-mark.svg" alt="" width="44" height="44">
        <span class="brand-copy">
          <span class="brand-name">Xclusive <em>Beauty</em></span>
          <span class="brand-sub">Palace &amp; Spa</span>
        </span>
      </a>
      <nav class="nav" aria-label="Main">${links}</nav>
      <div class="header-actions">
        <a class="btn btn-whatsapp" href="#" data-whatsapp-link target="_blank" rel="noopener">${ICONS.whatsapp}<span>Chat with us</span></a>
        <a class="btn btn-primary" href="/book">Book an appointment</a>
        <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav">${ICONS.menu}</button>
      </div>
    </div>
    <div class="wrap mobile-nav" id="mobile-nav">
      ${links}
      <div class="mobile-contact">
        <a href="tel:+2348128531743" data-phone-link data-phone-text>${ICONS.phone}<span>0812 853 1743</span></a>
        <a href="#" data-whatsapp-link target="_blank" rel="noopener">${ICONS.whatsapp}<span>Chat with us on WhatsApp</span></a>
        <p data-address>Onireke Adigbe, beside Double Crown Event Center, Abeokuta, Ogun State</p>
      </div>
      <a class="btn btn-primary btn-block" href="/book">Book an appointment</a>
    </div>
  </header>`;
}

function footer() {
  return `
  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="brand" href="/">
            <img class="brand-mark" src="/logo-mark.svg" alt="" width="44" height="44">
            <span class="brand-copy">
              <span class="brand-name">Xclusive <em>Beauty</em></span>
              <span class="brand-sub">Palace &amp; Spa</span>
            </span>
          </a>
          <p>Wigs, skin, nails, body care and beauty treatments under one roof in Abeokuta. Book the time that suits you.</p>
          <a class="btn btn-whatsapp footer-whatsapp" href="#" data-whatsapp-link target="_blank" rel="noopener">${ICONS.whatsapp}<span>Chat with us</span></a>
          <div class="socials">
            <a href="#" data-social="instagram" aria-label="Instagram" target="_blank" rel="noopener">${ICONS.instagram}</a>
            <a href="#" data-social="tiktok" aria-label="TikTok" target="_blank" rel="noopener">${ICONS.tiktok}</a>
            <a href="#" data-social="facebook" aria-label="Facebook" target="_blank" rel="noopener">${ICONS.facebook}</a>
          </div>
        </div>
        <div class="footer-col">
          <h4>Visit</h4>
          <ul>
            <li data-address>Onireke Adigbe, beside Double Crown Event Center, Abeokuta, Ogun State</li>
            <li><a href="tel:+2348128531743" data-phone-link data-phone-text>0812 853 1743</a></li>
            <li><a href="#" data-whatsapp-link target="_blank" rel="noopener">Chat with us on WhatsApp</a></li>
            <li><a href="#" data-maps-link target="_blank" rel="noopener">Get directions</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Explore</h4>
          <ul>
            <li><a href="/services">Services &amp; prices</a></li>
            <li><a href="/book">Book an appointment</a></li>
            <li><a href="/about">About the palace</a></li>
            <li><a href="/contact">Contact &amp; hours</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Hours</h4>
          <p data-hours>Mon–Sat, 9am–7pm<br>Sunday by appointment</p>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© <span data-year></span> Xclusive Beauty Palace and Spa. All rights reserved.</span>
      </div>
    </div>
  </footer>`;
}

async function loadConfig() {
  try {
    const res = await fetch("/api/services");
    if (!res.ok) return null;
    return (await res.json()).config;
  } catch {
    return null;
  }
}

function applyConfig(config) {
  if (!config) return;
  document.querySelectorAll("[data-address]").forEach((el) => {
    el.textContent = config.address.full || `${config.address.line1}, ${config.address.line2}`;
  });
  document.querySelectorAll("[data-phone-link]").forEach((el) => {
    el.href = `tel:${config.phone.replace(/\s/g, "")}`;
  });
  document.querySelectorAll("[data-phone-text]").forEach((el) => {
    el.textContent = config.phoneDisplay;
  });
  document.querySelectorAll("[data-email]").forEach((el) => {
    if (config.email) {
      el.href = `mailto:${config.email}`;
      el.textContent = config.email;
    } else {
      el.hidden = true;
    }
  });
  document.querySelectorAll("[data-whatsapp-link]").forEach((el) => {
    const message = "Hello Xclusive Beauty Palace and Spa, I would like to make an enquiry.";
    el.href = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`;
  });
  document.querySelectorAll("[data-maps-link]").forEach((el) => {
    if (config.mapsUrl) el.href = config.mapsUrl;
  });
  document.querySelectorAll("[data-social]").forEach((el) => {
    const key = el.dataset.social;
    if (config[key]) {
      el.href = config[key];
    } else {
      el.hidden = true;
    }
  });
  const hoursEl = document.querySelector("[data-hours]");
  if (hoursEl) {
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const apptDays = config.byAppointment || [];
    const openDays = days.filter((d) => config.hours[d] && !apptDays.includes(d));
    const closedDays = days.filter((d) => !config.hours[d]);
    const first = config.hours[openDays[0]];
    const fmt = (t) => {
      const [h, m] = t.split(":").map(Number);
      const suffix = h >= 12 ? "pm" : "am";
      return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${suffix}`;
    };
    const label = (d) => d[0].toUpperCase() + d.slice(1, 3);
    const range =
      openDays.length > 1
        ? `${label(openDays[0])}–${label(openDays[openDays.length - 1])}`
        : label(openDays[0]);
    const apptText = apptDays.length
      ? apptDays.map((d) => `${d[0].toUpperCase() + d.slice(1)} by appointment`).join("<br>")
      : "";
    const closedText = closedDays.length
      ? `${closedDays.map((d) => d[0].toUpperCase() + d.slice(1)).join(", ")} closed`
      : "";
    hoursEl.innerHTML = [
      `${range}, ${fmt(first.open)}–${fmt(first.close)}`,
      apptText,
      closedText,
    ]
      .filter(Boolean)
      .join("<br>");
  }
  const inlineHours = document.querySelector("[data-hours-inline]");
  if (inlineHours) {
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const apptDays = config.byAppointment || [];
    const openDays = days.filter((d) => config.hours[d] && !apptDays.includes(d));
    const closedDays = days.filter((d) => !config.hours[d]);
    const first = config.hours[openDays[0]];
    const fmt = (t) => {
      const [h, m] = t.split(":").map(Number);
      return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h >= 12 ? "pm" : "am"}`;
    };
    const label = (d) => d[0].toUpperCase() + d.slice(1, 3);
    const range =
      openDays.length > 1
        ? `${label(openDays[0])}–${label(openDays[openDays.length - 1])}`
        : label(openDays[0]);
    const parts = [`${range}, ${fmt(first.open)}–${fmt(first.close)}`];
    if (apptDays.length) {
      parts.push(`${apptDays.map((d) => d[0].toUpperCase() + d.slice(1)).join(", ")} by appointment`);
    }
    if (closedDays.length) {
      parts.push(`${closedDays.map((d) => d[0].toUpperCase() + d.slice(1)).join(", ")} closed`);
    }
    inlineHours.textContent = parts.join(" · ");
  }
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
  window.XBP_CONFIG = config;
}

function mount() {
  const headerSlot = document.querySelector("[data-site-header]");
  const footerSlot = document.querySelector("[data-site-footer]");
  if (headerSlot) headerSlot.innerHTML = header();
  if (footerSlot) footerSlot.innerHTML = footer();

  const toggle = document.querySelector(".menu-toggle");
  const mobile = document.querySelector(".mobile-nav");
  if (toggle && mobile) {
    toggle.addEventListener("click", () => {
      const open = mobile.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      toggle.innerHTML = open ? ICONS.close : ICONS.menu;
    });
  }

  loadConfig().then(applyConfig);
}

function inPreviewFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function whatsappParts(url) {
  try {
    const u = new URL(url);
    return {
      number: u.pathname.replace(/^\/+/, "").split("/")[0] || "",
      text: u.searchParams.get("text") || "",
    };
  } catch {
    return { number: "", text: "" };
  }
}

function openWhatsAppSheet(url) {
  const existing = document.querySelector("[data-wa-sheet]");
  if (existing) existing.remove();

  const { number, text } = whatsappParts(url);
  const cfg = window.XBP_CONFIG || {};
  const display = cfg.phoneDisplay || (number ? `+${number}` : "our number");
  const appHref = `whatsapp://send?phone=${encodeURIComponent(number)}${text ? `&text=${encodeURIComponent(text)}` : ""}`;

  const wrap = document.createElement("div");
  wrap.className = "wa-sheet";
  wrap.setAttribute("data-wa-sheet", "");
  wrap.innerHTML = `
    <div class="wa-sheet-card" role="dialog" aria-modal="true" aria-labelledby="wa-sheet-title">
      <button class="wa-sheet-close" type="button" aria-label="Close">${ICONS.close}</button>
      <p class="eyebrow">WhatsApp</p>
      <h3 id="wa-sheet-title">Message us on WhatsApp</h3>
      <p class="wa-sheet-copy">The preview blocked the new tab. Tap below and your chat will open with the message ready.</p>
      <div class="wa-sheet-actions">
        <a class="btn btn-whatsapp" href="${url}" target="_blank" rel="noopener">Open WhatsApp chat</a>
        <a class="btn btn-outline" href="${appHref}">Open in WhatsApp app</a>
      </div>
      <div class="wa-sheet-foot">
        <span>Or message <strong>${display}</strong></span>
        <button class="btn btn-quiet" type="button" data-wa-copy="number">Copy number</button>
        <button class="btn btn-quiet" type="button" data-wa-copy="link">Copy chat link</button>
      </div>
    </div>`;

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  function close() {
    wrap.remove();
    document.removeEventListener("keydown", onKey);
  }

  wrap.addEventListener("click", (e) => {
    if (e.target === wrap) close();
  });
  wrap.querySelector(".wa-sheet-close").addEventListener("click", close);
  document.addEventListener("keydown", onKey);

  wrap.querySelectorAll("[data-wa-copy]").forEach((copyBtn) => {
    copyBtn.addEventListener("click", async () => {
      const value =
        copyBtn.dataset.waCopy === "link"
          ? url
          : cfg.phoneDisplay || (number ? `+${number}` : "");
      if (!value) return;
      const label = copyBtn.textContent;
      let done = false;
      try {
        await navigator.clipboard.writeText(value);
        done = true;
      } catch {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        done = document.execCommand("copy");
        ta.remove();
      }
      if (done) {
        copyBtn.textContent = "Copied";
        setTimeout(() => {
          copyBtn.textContent = label;
        }, 2000);
      }
    });
  });

  document.body.appendChild(wrap);
  wrap.querySelector(".wa-sheet-close").focus();
}

document.addEventListener(
  "click",
  (event) => {
    if (!inPreviewFrame()) return;
    const link = event.target.closest("a");
    if (!link || link.closest("[data-wa-sheet]")) return;
    if (!/wa\.me|api\.whatsapp\.com/.test(link.href)) return;
    // WhatsApp refuses to load in a frame (X-Frame-Options: DENY), so open
    // a real tab. If the preview blocks popups, show direct-open buttons.
    event.preventDefault();
    event.stopPropagation();
    let opened = null;
    try {
      opened = window.open(link.href, "_blank");
      if (opened) opened.opener = null;
    } catch {
      opened = null;
    }
    if (!opened) {
      try {
        window.top.location.href = link.href;
        return;
      } catch {
        // Cross-origin top navigation is blocked; fall through to the sheet.
      }
    }
    if (!opened) openWhatsAppSheet(link.href);
  },
  true,
);

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}

window.XBP = { ICONS, loadConfig, applyConfig };
