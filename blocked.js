const site = new URLSearchParams(location.search).get("url");
const timer = document.getElementById("timer");
if (site) document.getElementById("url").textContent = site;

function formatLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${d ? d + "d " : ""}${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

let until = null; // remembered, because the entry is deleted once the timer ends

async function update() {
  const { sites = [] } = await chrome.storage.sync.get("sites");
  const entry = sites.find((s) => s && s.site === site);
  if (entry) until = entry.until ?? null;
  if (until != null) {
    const left = until - Date.now();
    if (left > 0) {
      timer.textContent = `Unblocks in ${formatLeft(left)}`;
    } else {
      // Timer done: offer a link back to the site.
      timer.replaceChildren("Timer finished — ");
      const a = document.createElement("a");
      a.href = "https://" + site;
      a.textContent = "open " + site;
      timer.append(a);
    }
  } else {
    timer.textContent = "";
  }
}

update();
setInterval(update, 1000);
