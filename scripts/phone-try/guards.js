// Runs before anything else on the practice page. The page has no shop behind it and sits in a locked-down frame, so
// whatever would leave the page (a new tab, a print, a download, a mail, a call to a server) says "practice" instead.
const pill = document.createElement("div");
pill.className = "practice-pill"; pill.setAttribute("role", "status");
let timer = 0;
export function practice(words = "Practice page: nothing was sent") {
  if (!pill.isConnected) document.body.append(pill);
  pill.textContent = words; pill.classList.add("on");
  clearTimeout(timer); timer = setTimeout(() => pill.classList.remove("on"), 3600);
}

// The browser may refuse to remember anything here: keep it in the page instead.
for (const name of ["localStorage", "sessionStorage"]) {
  try { window[name].setItem("practice", "1"); window[name].removeItem("practice"); } catch {
    const kept = new Map();
    Object.defineProperty(window, name, { configurable: true, value: { getItem: (k) => kept.get(String(k)) ?? null, setItem: (k, v) => { kept.set(String(k), String(v)); }, removeItem: (k) => { kept.delete(String(k)); }, clear: () => kept.clear(), key: (i) => [...kept.keys()][i] ?? null, get length() { return kept.size; } } });
  }
}
// What an earlier look at this page left behind doesn't count: every visit starts the same, in the phone app.
try { localStorage.removeItem("lm:phone-view"); } catch { /* kept in the page */ }

const own = (url) => { try { return new URL(url, document.baseURI).origin === location.origin || /^(data|blob):/.test(url); } catch { return false; } };
const realFetch = window.fetch?.bind(window);
window.fetch = async (what, init) => (own(String(what?.url || what)) && realFetch ? realFetch(what, init) : new Response("{}", { status: 503, headers: { "Content-Type": "application/json" } }));
navigator.sendBeacon = () => true;
window.open = () => { practice("Practice page: this would open a new tab"); return null; };
window.print = () => practice("Practice page: this would print");
window.addEventListener("practice-print", () => practice("Practice page: this would print"));
window.alert = (words) => practice(String(words)); window.confirm = () => false; window.prompt = () => null;
try { Object.defineProperty(navigator, "share", { configurable: true, value: async () => practice("Practice page: this would open your phone's share list") }); } catch { /* not there */ }

const press = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function click() { if (this.download) practice("Practice page: this would save a file"); else press.call(this); };
document.addEventListener("click", (e) => {
  const a = e.target instanceof Element && e.target.closest("a[href]");
  if (!a || a.getAttribute("href").startsWith("#")) return;
  e.preventDefault();
  practice(a.download ? "Practice page: this would save a file" : /^mailto:/.test(a.href) ? "Practice page: this would open your mail" : /^tel:/.test(a.href) ? "Practice page: this would call them" : "Practice page: this would leave the page");
}, true);
