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

// Fallback for sites the network rules can't catch.
// x.com installs a service worker that answers page loads from its cache, and
// in-app navigation only changes the URL with history.pushState; neither goes
// through declarativeNetRequest. So also check each URL a tab moves to.

// Same meaning as the rule's "||site" filter: the entry must start at the
// beginning of the host or of one of its subdomain labels.
function matchesEntry(url, site) {
  const rest = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  const hostEnd = rest.search(/[/?#]/);
  const hostLen = hostEnd === -1 ? rest.length : hostEnd;
  const s = site.toLowerCase();
  const r = rest.slice(0, hostLen).toLowerCase() + rest.slice(hostLen);
  for (let i = 0; i < hostLen; i++) {
    if ((i === 0 || r[i - 1] === ".") && r.startsWith(s, i)) return true;
  }
  return false;
}

async function blockedEntryFor(url) {
  if (!/^https?:/i.test(url)) return null;
  const now = Date.now();
  const { sites } = await chrome.storage.sync.get("sites");
  return toEntries(sites)
    .filter((e) => e.until == null || e.until > now)
    .map((e) => normalize(e.site))
    .find((site) => site && matchesEntry(url, site)) || null;
}

function showBlockedPage(tabId, site) {
  return chrome.tabs.update(tabId, {
    url: chrome.runtime.getURL("/blocked.html?url=" + encodeURIComponent(site))
  });
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url) return;
  const site = await blockedEntryFor(changeInfo.url);
  if (site) showBlockedPage(tabId, site);
});

// Rules only act on new loads, so a page that was already open when its site
// was added stays usable. Check every open tab against the list as well.
async function blockOpenTabs() {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    const url = tab.url || tab.pendingUrl;
    if (!url) continue;
    const site = await blockedEntryFor(url);
    if (site) showBlockedPage(tab.id, site).catch(() => {});
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.sites) blockOpenTabs();
});
chrome.runtime.onStartup.addListener(blockOpenTabs);
chrome.runtime.onInstalled.addListener(blockOpenTabs);
