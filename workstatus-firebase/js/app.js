import { firebaseConfig } from "./firebase-config.js";

/* ---------------- helpers ---------------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const niceDate = (s) => parse(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const TODAY = iso(new Date());
const COLORS = ["#e0123a", "#7b1fa2", "#ffb300", "#ff6b9d", "#21a366", "#1e88e5"];
const initials = (n) => n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const ago = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "Just now"; if (m < 60) return m + " min ago";
  const h = Math.round(m / 60); if (h < 24) return h + " hrs ago";
  return Math.round(h / 24) + " days ago";
};
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200); }

/* ---------------- data layer ---------------- */
const DEMO = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("YOUR");
let store;

if (DEMO) {
  $("demoBanner").hidden = false;
  const KEY = "ws-demo-v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  let state = load();
  if (!state) {
    // sample data, demo mode only
    const team = [["Ravi", "Employee"], ["Priya", "Employee"], ["Arjun", "Owner"], ["Meena", "Owner"]].map(([name, role], i) => ({ id: "t" + i, name, role, createdAt: Date.now() }));
    const tasks = ["Followed up with 3 clients on pending payments", "Prepared weekly stock report", "Fixed issues on website contact form", "Met supplier, finalised new rates", "Updated customer list in CRM", "Packed and shipped 12 orders", "Reviewed accounts and GST filing"];
    const entries = []; let k = 0;
    for (let d = 20; d >= 0; d--) {
      const day = new Date(); day.setDate(day.getDate() - d);
      team.forEach((t, i) => { if ((d + i) % 3 !== 0 || d === 0 && i < 2) entries.push({ id: "e" + k++, name: t.name, date: iso(day), work: tasks[(d + i) % tasks.length], createdAt: day.getTime() - i * 3600000 }); });
    }
    state = { team, entries };
  }
  const subs = { entries: [], team: [] };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} subs.entries.forEach((f) => f([...state.entries])); subs.team.forEach((f) => f([...state.team])); };
  const id = () => Math.random().toString(36).slice(2, 10);
  store = {
    onEntries: (f) => { subs.entries.push(f); f([...state.entries]); },
    onTeam: (f) => { subs.team.push(f); f([...state.team]); },
    addEntry: async (e) => { state.entries.push({ id: id(), ...e }); save(); },
    updateEntry: async (i, e) => { state.entries = state.entries.map((x) => (x.id === i ? { ...x, ...e } : x)); save(); },
    deleteEntry: async (i) => { state.entries = state.entries.filter((x) => x.id !== i); save(); },
    addMember: async (m) => { state.team.push({ id: id(), ...m }); save(); },
    deleteMember: async (i) => { state.team = state.team.filter((x) => x.id !== i); save(); },
  };
} else {
  const V = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const { getAuth, signInAnonymously, onAuthStateChanged } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = fs.getFirestore(app);
  // Invisible sign-in: no login screen, but keeps the database closed to random internet bots.
  await new Promise((res, rej) => { onAuthStateChanged(auth, (u) => u && res(u)); signInAnonymously(auth).catch(rej); })
    .catch((e) => { toast("Firebase sign-in failed. Enable Anonymous auth."); console.error(e); });
  const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  store = {
    onEntries: (f) => fs.onSnapshot(fs.collection(db, "entries"), (s) => f(list(s)), (e) => { console.error(e); toast("Can't read entries — check Firestore rules."); }),
    onTeam: (f) => fs.onSnapshot(fs.collection(db, "team"), (s) => f(list(s)), (e) => console.error(e)),
    addEntry: (e) => fs.addDoc(fs.collection(db, "entries"), e),
    updateEntry: (i, e) => fs.updateDoc(fs.doc(db, "entries", i), e),
    deleteEntry: (i) => fs.deleteDoc(fs.doc(db, "entries", i)),
    addMember: (m) => fs.addDoc(fs.collection(db, "team"), m),
    deleteMember: (i) => fs.deleteDoc(fs.doc(db, "team", i)),
  };
}

/* ---------------- state ---------------- */
let entries = [], team = [], editing = null, rangeDays = 30, page = 1;
const PER_PAGE = 10;
const getMe = () => { try { return localStorage.getItem("ws-me") || ""; } catch { return ""; } };
const setMe = (n) => { try { localStorage.setItem("ws-me", n); } catch {} };
const colorOf = (name) => COLORS[Math.max(0, team.findIndex((t) => t.name === name)) % COLORS.length];
const roleOf = (name) => team.find((t) => t.name === name)?.role || "Employee";

$("today").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
$("fDate").value = TODAY;

/* ---------------- navigation ---------------- */
const TITLES = { dashboard: "Dashboard", add: "Add Status", reports: "Reports", team: "Team" };
function show(view) {
  if (!TITLES[view]) view = "dashboard";
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== "view-" + view));
  document.querySelectorAll(".nav").forEach((a) => a.classList.toggle("active", a.dataset.view === view));
  $("topTitle").textContent = TITLES[view];
  $("sidebar").classList.remove("open");
  if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  if (view === "dashboard") renderDashboard();
}
document.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-view],[data-goto]");
  if (nav) { e.preventDefault(); show(nav.dataset.view || nav.dataset.goto); }
});
window.addEventListener("hashchange", () => show(location.hash.slice(1)));
$("hamb").onclick = () => $("sidebar").classList.toggle("open");

/* ---------------- names ---------------- */
function fillNames() {
  const opts = team.map((t) => `<option>${esc(t.name)}</option>`).join("");
  for (const id of ["me", "fName", "rName"]) {
    const el = $(id), cur = el.value || (id !== "rName" ? getMe() : "");
    el.innerHTML = (id === "rName" ? '<option value="">Everyone</option>' : '<option value="">Choose your name</option>') + opts;
    if (team.some((t) => t.name === cur)) el.value = cur;
  }
  const me = $("me").value;
  $("avatar").textContent = me ? initials(me) : "?";
  $("avatar").style.background = me ? colorOf(me) : "";
  $("teamList").innerHTML = team.length
    ? team.map((t) => `<div class="tm"><span class="avatar" style="background:${colorOf(t.name)}">${esc(initials(t.name))}</span><span class="nm">${esc(t.name)}</span><span class="badge ${t.role === "Owner" ? "b-own" : "b-emp"}">${esc(t.role)}</span><button class="act" data-rmm="${esc(t.id)}">Remove</button></div>`).join("")
    : '<p class="sub">No members yet. Add your team above.</p>';
}
$("me").onchange = () => { setMe($("me").value); $("fName").value = $("me").value; fillNames(); };
$("teamForm").onsubmit = async (e) => {
  e.preventDefault();
  const name = $("tName").value.trim();
  if (!name || team.some((t) => t.name.toLowerCase() === name.toLowerCase())) return toast("Name already exists");
  await store.addMember({ name, role: $("tRole").value, createdAt: Date.now() });
  $("tName").value = ""; toast("Member added");
};
$("teamList").onclick = async (e) => {
  const id = e.target.dataset.rmm; if (!id) return;
  if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Sure?"; return; }
  await store.deleteMember(id); toast("Member removed");
};

/* ---------------- form ---------------- */
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const data = { name: $("fName").value, date: $("fDate").value, work: $("fWork").value.trim() };
  if (!data.name || !data.date || !data.work) return;
  $("fSave").disabled = true; $("fMsg").textContent = "Saving…";
  try {
    if (editing) await store.updateEntry(editing, { ...data, updatedAt: Date.now() });
    else await store.addEntry({ ...data, createdAt: Date.now() });
    setMe(data.name); fillNames();
    toast(editing ? "Status updated" : "Status saved");
    resetForm(); show("dashboard");
  } catch (err) { console.error(err); $("fMsg").textContent = "Could not save. Check your connection."; }
  $("fSave").disabled = false;
};
function resetForm() {
  editing = null; $("fWork").value = ""; $("fDate").value = TODAY; $("fMsg").textContent = "";
  $("formTitle").textContent = "Add Today's Work"; $("fSave").textContent = "Save Status"; $("fCancel").hidden = true;
}
$("fCancel").onclick = () => { resetForm(); show("reports"); };

function startEdit(id) {
  const r = entries.find((x) => x.id === id); if (!r) return;
  editing = id; $("fName").value = r.name; $("fDate").value = r.date; $("fWork").value = r.work;
  $("formTitle").textContent = "Edit Work Status"; $("fSave").textContent = "Update Status"; $("fCancel").hidden = false;
  show("add");
}
document.addEventListener("click", async (e) => {
  const ed = e.target.dataset.ed, del = e.target.dataset.del;
  if (ed) startEdit(ed);
  if (del) {
    if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Sure?"; setTimeout(() => { e.target.dataset.sure = ""; e.target.textContent = "Delete"; }, 3000); return; }
    await store.deleteEntry(del); toast("Deleted");
  }
});

/* ---------------- dashboard ---------------- */
let areaChart, donutChart;
function daysBack(n) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(iso(d)); } return out; }

function renderDashboard() {
  if ($("view-dashboard").hidden) return;
  const startRange = daysBack(rangeDays)[0];
  const inRange = entries.filter((e) => e.date >= startRange);
  const weekStart = daysBack(7)[0];
  const todays = entries.filter((e) => e.date === TODAY);
  const doneToday = new Set(todays.map((e) => e.name));
  const pending = team.filter((t) => !doneToday.has(t.name)).map((t) => t.name);

  $("statTotal").textContent = entries.length;
  $("statRange").textContent = inRange.length;
  $("statRangeLbl").textContent = rangeDays === 365 ? "Last 12 months" : `Last ${rangeDays} days`;
  $("gToday").textContent = todays.length;
  $("gWeek").textContent = entries.filter((e) => e.date >= weekStart).length;
  $("gPending").textContent = pending.length;
  $("gPendingNames").textContent = pending.length ? pending.join(", ") : "Everyone has updated ✓";
  $("gTeam").textContent = team.length;

  // mini bars on gradient cards (last 10 days counts)
  const last10 = daysBack(10).map((d) => entries.filter((e) => e.date === d).length);
  const mx = Math.max(1, ...last10);
  $("bars1").innerHTML = $("bars4").innerHTML = last10.map((v) => `<span style="height:${Math.max(8, (v / mx) * 100)}%"></span>`).join("");

  // area chart – one line per person
  let labels, keys;
  if (rangeDays === 365) {
    keys = []; labels = [];
    for (let i = 11; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); keys.push(iso(d).slice(0, 7)); labels.push(d.toLocaleDateString("en-IN", { month: "short" })); }
  } else {
    keys = daysBack(rangeDays); labels = keys.map((k) => parse(k).toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
  }
  const match = (e, k) => (rangeDays === 365 ? e.date.slice(0, 7) === k : e.date === k);
  const people = team.length ? team.map((t) => t.name) : [...new Set(entries.map((e) => e.name))];
  const grad = (ctx) => {
    const { chart } = ctx; const a = chart.chartArea; if (!a) return "rgba(224,18,58,.2)";
    const g = chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
    g.addColorStop(0, "rgba(224,18,58,.45)"); g.addColorStop(1, "rgba(123,31,162,.03)"); return g;
  };
  const goal = rangeDays === 365 ? null : team.length;
  const datasets = [
    { label: "Updates", data: keys.map((k) => inRange.filter((e) => match(e, k)).length), borderColor: "#e0123a", backgroundColor: grad, fill: true, tension: 0.45, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: "#7b1fa2", borderWidth: 2.5 },
  ];
  if (goal) datasets.push({ label: "Team size", data: keys.map(() => goal), borderColor: "#7b1fa2", borderDash: [5, 5], borderWidth: 1.5, pointRadius: 0, fill: false });
  if (window.Chart) {
    const opts = { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 8, usePointStyle: true, font: { size: 11, family: "Poppins" } } } },
      scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { precision: 0, font: { size: 10 } }, grid: { color: "#f3e6e9" } } } };
    if (areaChart) { areaChart.data = { labels, datasets }; areaChart.update(); }
    else areaChart = new Chart($("areaChart"), { type: "line", data: { labels, datasets }, options: opts });
  }

  // mini stats per person (this range)
  $("miniStats").innerHTML = people.slice(0, 4).map((p, i) => `<div class="ms"><span class="dot" style="background:${COLORS[i % COLORS.length]}">${esc(initials(p))}</span><div><div class="small">${esc(p)}</div><div class="n">${inRange.filter((e) => e.name === p).length} updates</div></div></div>`).join("") || '<p class="sub">Add team members to see stats.</p>';

  // donut – share by person
  const counts = people.map((p) => inRange.filter((e) => e.name === p).length);
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  if (window.Chart) {
    const data = { labels: people, datasets: [{ data: counts.some(Boolean) ? counts : people.map(() => 1), backgroundColor: people.map((_, i) => COLORS[i % COLORS.length]), borderWidth: 0 }] };
    if (donutChart) { donutChart.data = data; donutChart.update(); }
    else donutChart = new Chart($("donutChart"), { type: "doughnut", data, options: { responsive: true, maintainAspectRatio: false, cutout: "72%", plugins: { legend: { display: false } } } });
  }
  $("donutLegend").innerHTML = people.slice(0, 4).map((p, i) => `<div class="lg"><div class="v">${Math.round((counts[i] / total) * 100)}<sup>%</sup></div><div class="k"><i style="background:${COLORS[i % COLORS.length]}"></i>${esc(p)}</div></div>`).join("");

  // timeline
  const recent = [...entries].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).slice(0, 5);
  $("timeline").innerHTML = recent.length ? recent.map((r) => `<li><span class="t">${esc(ago(r.updatedAt || r.createdAt || Date.now()))}</span><span class="b" style="background:${colorOf(r.name)}">${esc(initials(r.name))}</span><div><div class="h">${esc(r.name)} ${r.updatedAt ? "updated" : "added"} status</div><div class="d">${esc(r.work)}</div></div></li>`).join("") : '<li><span></span><span></span><span class="sub">No activity yet.</span></li>';

  // latest table
  const latest = sorted(entries).slice(0, 5);
  $("latestTable").innerHTML = tableHTML(latest, false);
}
$("rangeTabs").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  rangeDays = +b.dataset.days;
  document.querySelectorAll("#rangeTabs button").forEach((x) => x.classList.toggle("on", x === b));
  renderDashboard();
};

/* ---------------- tables / reports ---------------- */
const sorted = (arr) => [...arr].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
function tableHTML(rows, withActions) {
  const head = `<thead><tr><th>Date</th><th>Name</th><th>Role</th><th>Work Done</th>${withActions ? "<th>Action</th>" : ""}</tr></thead>`;
  if (!rows.length) return head + `<tbody><tr><td class="empty" colspan="5">No work status found.</td></tr></tbody>`;
  return head + "<tbody>" + rows.map((r) => {
    const role = roleOf(r.name);
    return `<tr><td class="nowrap">${esc(niceDate(r.date))}</td><td class="nowrap"><b>${esc(r.name)}</b></td><td><span class="badge ${role === "Owner" ? "b-own" : "b-emp"}">${esc(role)}</span></td><td class="work">${esc(r.work)}</td>${withActions ? `<td class="nowrap"><button class="act" data-ed="${esc(r.id)}">Edit</button><button class="act" data-del="${esc(r.id)}">Delete</button></td>` : ""}</tr>`;
  }).join("") + "</tbody>";
}
function filtered() {
  const n = $("rName").value, a = $("rFrom").value, b = $("rTo").value, q = $("rSearch").value.trim().toLowerCase();
  return sorted(entries).filter((e) => (!n || e.name === n) && (!a || e.date >= a) && (!b || e.date <= b) && (!q || (e.work + " " + e.name).toLowerCase().includes(q)));
}
function renderReport() {
  const rows = filtered();
  const pagesN = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  page = Math.min(page, pagesN);
  const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  $("reportTable").innerHTML = tableHTML(slice, true);
  $("pagerInfo").textContent = rows.length ? `Showing ${(page - 1) * PER_PAGE + 1} to ${(page - 1) * PER_PAGE + slice.length} of ${rows.length} entries` : "";
  $("pages").innerHTML = pagesN > 1 ? Array.from({ length: pagesN }, (_, i) => `<button class="${i + 1 === page ? "on" : ""}" data-pg="${i + 1}">${i + 1}</button>`).join("") : "";
}
$("pages").onclick = (e) => { const p = e.target.dataset.pg; if (p) { page = +p; renderReport(); } };
["rName", "rFrom", "rTo", "rSearch"].forEach((id) => $(id).addEventListener("input", () => { page = 1; renderReport(); }));

/* ---------------- export ---------------- */
function fileName(ext) {
  const n = $("rName").value, a = $("rFrom").value, b = $("rTo").value;
  return `work-status${n ? "-" + n.replace(/[^\w-]+/g, "_") : ""}${a || b ? `-${a || "start"}_to_${b || TODAY}` : "-" + TODAY}.${ext}`;
}
const exportRows = () => filtered().map((r) => [niceDate(r.date), r.name, roleOf(r.name), r.work]);
$("btnXls").onclick = () => {
  const rows = exportRows(); if (!rows.length) return toast("Nothing to download");
  const ws = XLSX.utils.aoa_to_sheet([["Date", "Name", "Role", "Work Done"], ...rows]);
  ws["!cols"] = [{ wch: 14 }, { wch: 16 }, { wch: 10 }, { wch: 80 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Work Status");
  XLSX.writeFile(wb, fileName("xlsx"));
};
$("btnPdf").onclick = () => {
  const rows = exportRows(); if (!rows.length) return toast("Nothing to download");
  const doc = new window.jspdf.jsPDF({ unit: "pt", format: "a4" });
  doc.setFillColor(224, 18, 58); doc.rect(0, 0, 595, 64, "F");
  doc.setTextColor(255); doc.setFontSize(20); doc.text("Daily Work Status Report", 40, 40);
  doc.setFontSize(10); doc.text(new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }), 555, 40, { align: "right" });
  doc.autoTable({ startY: 84, head: [["Date", "Name", "Role", "Work Done"]], body: rows, margin: { left: 40, right: 40 },
    headStyles: { fillColor: [43, 43, 58] }, alternateRowStyles: { fillColor: [253, 241, 243] },
    styles: { fontSize: 10, cellPadding: 6, valign: "top" }, columnStyles: { 0: { cellWidth: 75 }, 1: { cellWidth: 70 }, 2: { cellWidth: 60 } } });
  doc.save(fileName("pdf"));
};

/* ---------------- live data ---------------- */
const valid = (e) => typeof e.name === "string" && typeof e.date === "string" && typeof e.work === "string";
store.onTeam((list) => { team = list.filter((t) => typeof t.name === "string").sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); fillNames(); renderDashboard(); renderReport(); });
store.onEntries((list) => { entries = list.filter(valid); renderDashboard(); renderReport(); });

show(location.hash.slice(1) || "dashboard");
