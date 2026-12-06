// Each block-list entry: { site: "www.youtube.com", until: <ms timestamp> | null }
//   until = null   -> blocked until you remove it (can be removed any time)
//   until = number -> blocked and locked until that time, then removed automatically
const DEFAULT_SITES = [{ site: "www.youtube.com", until: null }];
const ALARM = "expire-timers";

function normalize(entry) {
  return entry.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "");
}

// Accept the old format (plain strings) as well as objects.
function toEntries(sites) {
  return (sites || [])
    .map((s) => (typeof s === "string" ? { site: s, until: null } : s))
    .filter((s) => s && s.site);
}

// Serialize syncs so two quick storage changes can't race each other.
let queue = Promise.resolve();
function syncRules() {
  queue = queue.then(doSync, doSync);
  return queue;
}

async function doSync() {
  const now = Date.now();
  const stored = await chrome.storage.sync.get("sites");
  const all = toEntries(stored.sites);
  const active = all.filter((e) => e.until == null || e.until > now);

  // Drop finished timers (and migrate old string entries) in storage.
  if (active.length !== all.length || (stored.sites || []).some((s) => typeof s === "string")) {
    await chrome.storage.sync.set({ sites: active });
  }

  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const addRules = active
    .map((e) => normalize(e.site))
    .filter(Boolean)
    .map((site, i) => ({
      id: i + 1,
      priority: 1,
      action: {
        type: "redirect",
        redirect: { extensionPath: "/blocked.html?url=" + encodeURIComponent(site) }
      },
      condition: {
        // "||" anchors to the start of the host (any scheme).
        urlFilter: "||" + site,
        resourceTypes: ["main_frame"]
      }
    }));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules
  });

  // Wake up when the next timer runs out.
  const next = Math.min(...active.filter((e) => e.until != null).map((e) => e.until));
  await chrome.alarms.clear(ALARM);
  if (Number.isFinite(next)) {
    chrome.alarms.create(ALARM, { when: next + 1000 });
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const { sites } = await chrome.storage.sync.get("sites");
  if (!Array.isArray(sites)) {
    await chrome.storage.sync.set({ sites: DEFAULT_SITES });
  }
  await syncRules();
});

chrome.runtime.onStartup.addListener(syncRules);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) syncRules();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.sites) syncRules();
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
