// Counts which floors, units and styles people look at, so the owner can see what interests buyers.
// No cookies and nothing about the person: only "unit 604 was opened once more today".
const queue = [];
const seen = new Set();
let timer;

function send() {
  clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const body = new Blob([JSON.stringify({ events: queue.splice(0, 20) })], { type: 'application/json' });
  if (!navigator.sendBeacon?.('/api/track', body))
    fetch('/api/track', { method: 'POST', body, keepalive: true }).catch(() => {});
}
export function track(kind, item) {
  const key = `${kind}:${item}`;
  if (seen.has(key) || navigator.webdriver) return; // once per visit, and not our own tests
  seen.add(key);
  queue.push([kind, String(item)]);
  timer ??= setTimeout(send, 4000);
}
if (typeof window !== 'undefined') addEventListener('pagehide', send);
