const form = document.getElementById("add-form");
const input = document.getElementById("site-input");
const duration = document.getElementById("duration");
const list = document.getElementById("site-list");
const choice = document.getElementById("site-choice");

// The pull-down defaults to YouTube; "Other site…" shows the text box.
choice.addEventListener("change", () => {
  const other = choice.value === "other";
  input.hidden = !other;
  input.required = other;
  if (other) input.focus();
});

const EXTEND_OPTIONS = [
  ["0.5", "+30 min"], ["1", "+1 hour"], ["2", "+2 hours"], ["3", "+3 hours"],
  ["6", "+6 hours"], ["12", "+12 hours"], ["24", "+24 hours"],
  ["48", "+2 days"], ["72", "+3 days"], ["168", "+7 days"]
];

async function extend(siteName, hours, label) {
  const sites = await getSites();
  const target = sites.find((e) => e.site === siteName);
  if (!target) return render();
  const locked = isLocked(target);
  const msg = locked
    ? `Extend the block on ${siteName} by ${label.slice(1)}?`
    : `Lock ${siteName} for ${label.slice(1)}?\nYou won't be able to remove it until the timer ends.`;
  if (!confirm(msg)) return;
  // Add time on top of the current lock, or start a lock from now.
  const base = locked ? target.until : Date.now();
  target.until = base + hours * 3600 * 1000;
  await chrome.storage.sync.set({ sites });
  render();
}

function normalize(entry) {
  return entry.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "");
}

function formatLeft(ms) {
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d) return `${d}d ${h}h ${m}m`;
  return h ? `${h}h ${m}m` : `${m}m`;
}

async function getSites() {
  const { sites = [] } = await chrome.storage.sync.get("sites");
  const now = Date.now();
  return sites
    .map((s) => (typeof s === "string" ? { site: s, until: null } : s))
    .filter((e) => e && e.site && (e.until == null || e.until > now));
}

const isLocked = (e) => e.until != null && e.until > Date.now();

async function render() {
  const sites = await getSites();
  list.replaceChildren();
  if (sites.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nothing blocked yet.";
    list.append(li);
    return;
  }
  for (const entry of sites) {
    const li = document.createElement("li");

    const info = document.createElement("div");
    const label = document.createElement("div");
    label.className = "site";
    label.textContent = entry.site;
    const status = document.createElement("div");
    status.className = "status";
    if (isLocked(entry)) {
      status.classList.add("locked");
      // Show the date as well when the lock doesn't end today.
      const end = new Date(entry.until);
      const time = { hour: "2-digit", minute: "2-digit" };
      const ends = end.toDateString() === new Date().toDateString()
        ? end.toLocaleTimeString([], time)
        : end.toLocaleString([], { month: "short", day: "numeric", ...time });
      status.textContent = `🔒 Locked — ${formatLeft(entry.until - Date.now())} left (until ${ends})`;
    } else {
      status.textContent = "No timer";
    }
    info.append(label, status);

    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.disabled = isLocked(entry);
    remove.title = remove.disabled ? "Locked until the timer runs out" : "";
    remove.addEventListener("click", async () => {
      const current = await getSites();
      const target = current.find((e) => e.site === entry.site);
      if (target && isLocked(target)) return render();
      await chrome.storage.sync.set({ sites: current.filter((e) => e.site !== entry.site) });
      render();
    });

    const extendSelect = document.createElement("select");
    for (const [value, text] of EXTEND_OPTIONS) {
      extendSelect.add(new Option(text, value, false, value === "1"));
    }
    const extendBtn = document.createElement("button");
    extendBtn.className = "extend";
    extendBtn.textContent = isLocked(entry) ? "Extend" : "Lock";
    extendBtn.addEventListener("click", () =>
      extend(entry.site, Number(extendSelect.value), extendSelect.selectedOptions[0].text)
    );

    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(extendSelect, extendBtn, remove);

    li.append(info, actions);
    list.append(li);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const site = normalize(choice.value === "other" ? input.value : choice.value);
  if (!site) return;

  const hours = Number(duration.value);
  if (hours > 0 && !confirm(`Block ${site} for ${duration.selectedOptions[0].text}?\nYou won't be able to remove it until the timer ends.`)) {
    return;
  }
  const until = hours > 0 ? Date.now() + hours * 3600 * 1000 : null;

  const sites = await getSites();
  const existing = sites.find((s) => s.site === site);
  if (!existing) {
    sites.push({ site, until });
  } else if (isLocked(existing)) {
    // Already locked: a new timer can only make the lock longer.
    if (until != null) existing.until = Math.max(existing.until, until);
  } else {
    existing.until = until;
  }
  await chrome.storage.sync.set({ sites });
  input.value = "";
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.sites) render();
});

// Keep the countdowns fresh.
// Skip while the user is using a control in the list, so a pull-down isn't reset under them.
setInterval(() => {
  if (!list.contains(document.activeElement)) render();
}, 30000);
render();
