(function () {
  const HK = window.LivEZHousekeeping;
  if (!HK) return;

  const HASH = "#/housekeeping";
  let tab = "daily";
  let q = "";
  let propertyId = "";
  let assigneeId = "";
  let status = "";
  let editing = null;
  let root = null;

  function isOpen() {
    return location.hash === HASH || location.hash.indexOf(HASH + "?") === 0;
  }

  function ensureNav() {
    const nav = document.querySelector("aside nav");
    if (!nav || nav.querySelector("[data-hk-nav]")) return;
    const a = document.createElement("a");
    a.href = HASH;
    a.dataset.hkNav = "1";
    a.innerHTML = '<span class="ni">☰</span>Housekeeping';
    const tickets = [...nav.querySelectorAll("a")].find((el) => (el.getAttribute("href") || "").indexOf("/tickets") >= 0);
    if (tickets && tickets.nextSibling) nav.insertBefore(a, tickets.nextSibling);
    else nav.appendChild(a);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      location.hash = HASH;
    });
  }

  function markNav() {
    const nav = document.querySelector("aside nav");
    if (!nav) return;
    nav.querySelectorAll("a").forEach((el) => {
      if (el.dataset.hkNav) el.classList.toggle("active", isOpen());
      else if (isOpen()) el.classList.remove("active");
    });
  }

  function ensureRoot() {
    const main = document.querySelector("main");
    if (!main) return null;
    root = document.getElementById("hk-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "hk-root";
      main.appendChild(root);
    } else if (root.parentNode !== main) {
      main.appendChild(root);
    }
    return root;
  }

  function staffOptions(selected) {
    return (
      '<option value="">Anyone</option>' +
      HK.crew()
        .map(
          (c) =>
            `<option value="${HK.esc(c.id)}"${c.id === selected ? " selected" : ""}>${HK.esc(c.name)} · ${HK.esc(c.role)}</option>`
        )
        .join("")
    );
  }

  function propertyOptions(selected, allLabel) {
    return (
      (allLabel ? `<option value="">${allLabel}</option>` : "") +
      HK.properties()
        .map(
          (p) =>
            `<option value="${HK.esc(p.id)}"${p.id === selected ? " selected" : ""}>${HK.esc(p.name)}</option>`
        )
        .join("")
    );
  }

  function filtered(state) {
    return state.tasks.filter((t) => {
      if (t.cadence !== tab) return false;
      if (propertyId && t.propertyId !== propertyId) return false;
      if (assigneeId && t.assigneeId !== assigneeId) return false;
      const done = HK.isDone(t, state);
      if (status === "pending" && done) return false;
      if (status === "done" && !done) return false;
      if (q) {
        const hay = (t.title + " " + t.area + " " + HK.memberName(t.assigneeId) + " " + HK.propertyName(t.propertyId)).toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function cadenceLabel(c) {
    return c === "weekly" ? "Weekly" : c === "monthly" ? "Monthly" : "Daily";
  }

  function render() {
    ensureNav();
    markNav();
    const open = isOpen();
    document.body.classList.toggle("hk-open", open);
    const existing = document.getElementById("hk-root");
    if (existing) existing.style.display = open ? "" : "none";
    if (!open) return;
    const el = ensureRoot();
    if (!el) return;
    const state = HK.read();
    const daily = HK.progress(state.tasks.filter((t) => t.cadence === "daily"), state);
    const weekly = HK.progress(state.tasks.filter((t) => t.cadence === "weekly"), state);
    const monthly = HK.progress(state.tasks.filter((t) => t.cadence === "monthly"), state);
    const list = filtered(state);
    const form = editing
      ? `<div class="overlay" data-hk-close>
          <div class="modal" data-hk-stop>
            <div class="mhead"><h3>${editing.id ? "Edit task" : "New task"}</h3><button class="icon" data-hk-cancel>✕</button></div>
            <div class="form">
              <label class="field"><span>Task title</span><input id="hk-title" value="${HK.esc(editing.title)}" placeholder="e.g. Sweep corridors"></label>
              <label class="field"><span>Schedule</span>
                <select id="hk-cadence">
                  <option value="daily"${editing.cadence === "daily" ? " selected" : ""}>Daily</option>
                  <option value="weekly"${editing.cadence === "weekly" ? " selected" : ""}>Weekly</option>
                  <option value="monthly"${editing.cadence === "monthly" ? " selected" : ""}>Monthly</option>
                </select>
              </label>
              <label class="field"><span>Area / room</span><input id="hk-area" value="${HK.esc(editing.area)}" placeholder="e.g. Bathrooms"></label>
              <label class="field"><span>Property</span><select id="hk-prop">${propertyOptions(editing.propertyId)}</select></label>
              <label class="field"><span>Assigned staff</span><select id="hk-asg">${staffOptions(editing.assigneeId)}</select></label>
              <label class="field" style="grid-column:1/-1"><span>Notes</span><textarea id="hk-notes" placeholder="Optional instructions for staff">${HK.esc(editing.notes)}</textarea></label>
            </div>
            <div class="mfoot">
              <button class="btn ghost" data-hk-cancel>Cancel</button>
              <button class="btn" data-hk-save>Save task</button>
            </div>
          </div>
        </div>`
      : "";

    el.innerHTML = `
      <div class="hk-mobilebar">
        <div class="logo">Liv<b>EZ</b></div>
        <a class="btn ghost sm" href="#/">Dashboard</a>
      </div>
      <div class="head">
        <div>
          <h1>Housekeeping & staff checklists</h1>
          <p class="muted">Daily, weekly and monthly work across your properties</p>
        </div>
        <div class="row wrap">
          <a class="btn ghost hk-stafflink" href="../staff/">Open staff app</a>
          <button class="btn" data-hk-new>+ Add task</button>
        </div>
      </div>
      <div class="grid4">
        <div class="card stat"><div class="muted small">Daily</div><div class="big">${daily.done}/${daily.total}</div><div class="muted small">completed today</div></div>
        <div class="card stat"><div class="muted small">Weekly</div><div class="big">${weekly.done}/${weekly.total}</div><div class="muted small">completed this week</div></div>
        <div class="card stat"><div class="muted small">Monthly</div><div class="big">${monthly.done}/${monthly.total}</div><div class="muted small">completed this month</div></div>
        <div class="card stat"><div class="muted small">Still pending</div><div class="big">${daily.pending + weekly.pending + monthly.pending}</div><div class="muted small">across all schedules</div></div>
      </div>
      <div class="filters">
        <div class="tabs">
          <button class="${tab === "daily" ? "on" : ""}" data-hk-tab="daily">Daily</button>
          <button class="${tab === "weekly" ? "on" : ""}" data-hk-tab="weekly">Weekly</button>
          <button class="${tab === "monthly" ? "on" : ""}" data-hk-tab="monthly">Monthly</button>
        </div>
        <input id="hk-q" placeholder="Search tasks…" value="${HK.esc(q)}">
        <select id="hk-fprop">${propertyOptions(propertyId, "All properties")}</select>
        <select id="hk-fasg">${'<option value="">All staff</option>' + HK.crew().map((c) => `<option value="${HK.esc(c.id)}"${c.id === assigneeId ? " selected" : ""}>${HK.esc(c.name)}</option>`).join("")}</select>
        <select id="hk-fstat">
          <option value="">Any status</option>
          <option value="pending"${status === "pending" ? " selected" : ""}>Pending</option>
          <option value="done"${status === "done" ? " selected" : ""}>Completed</option>
        </select>
      </div>
      <div class="card np">
        <table>
          <thead><tr><th></th><th>Task</th><th>Area</th><th>Property</th><th>Assigned</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map((t) => {
                      const c = HK.completion(t, state);
                      return `<tr class="${c ? "hk-done" : ""}">
                        <td><input class="hk-check" type="checkbox" data-hk-tick="${HK.esc(t.id)}" ${c ? "checked" : ""}></td>
                        <td><b class="hk-title">${HK.esc(t.title)}</b>${t.notes ? `<div class="muted small">${HK.esc(t.notes)}</div>` : ""}${c && c.note ? `<div class="muted small hk-note">Note: ${HK.esc(c.note)}</div>` : ""}</td>
                        <td>${HK.esc(t.area)}</td>
                        <td>${HK.esc(HK.propertyName(t.propertyId).replace("LivEZ ", ""))}</td>
                        <td>${HK.esc(HK.memberName(t.assigneeId))}</td>
                        <td>${c ? `<span class="badge ok">Completed</span><div class="muted small">${HK.esc(c.by)} · ${HK.esc(HK.formatWhen(c.at))}</div>` : `<span class="badge warn">Pending</span>`}</td>
                        <td class="ra"><button class="btn sm ghost" data-hk-edit="${HK.esc(t.id)}">Edit</button> <button class="btn sm ghost" data-hk-del="${HK.esc(t.id)}">Delete</button></td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="7" class="hk-empty">No ${cadenceLabel(tab).toLowerCase()} tasks match these filters.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      ${form}
    `;
  }

  function openNew() {
    editing = {
      title: "",
      cadence: tab,
      area: "",
      propertyId: propertyId || (HK.properties()[0] || {}).id || "p1",
      assigneeId: "",
      notes: "",
    };
    render();
  }

  document.addEventListener("click", (e) => {
    if (!isOpen() && !e.target.closest("[data-hk-nav]")) return;
    const t = e.target.closest("[data-hk-tab],[data-hk-new],[data-hk-edit],[data-hk-del],[data-hk-save],[data-hk-cancel],[data-hk-close]");
    if (!t) return;
    if (t.dataset.hkTab) {
      tab = t.dataset.hkTab;
      return render();
    }
    if (t.hasAttribute("data-hk-new")) return openNew();
    if (t.dataset.hkEdit) {
      const task = HK.read().tasks.find((x) => x.id === t.dataset.hkEdit);
      if (task) {
        editing = { ...task };
        render();
      }
      return;
    }
    if (t.dataset.hkDel) {
      if (confirm("Delete this task from the checklist?")) HK.deleteTask(t.dataset.hkDel);
      return;
    }
    if (t.hasAttribute("data-hk-cancel") || (t.hasAttribute("data-hk-close") && e.target === t)) {
      editing = null;
      return render();
    }
    if (t.hasAttribute("data-hk-save")) {
      const title = document.getElementById("hk-title").value.trim();
      if (!title) return alert("Please enter a task title.");
      const data = {
        title,
        cadence: document.getElementById("hk-cadence").value,
        area: document.getElementById("hk-area").value.trim() || "General",
        propertyId: document.getElementById("hk-prop").value,
        assigneeId: document.getElementById("hk-asg").value,
        notes: document.getElementById("hk-notes").value.trim(),
      };
      if (editing.id) HK.editTask(editing.id, data);
      else HK.addTask(data);
      tab = data.cadence;
      editing = null;
      render();
    }
  });

  document.addEventListener("change", (e) => {
    if (!isOpen()) return;
    if (e.target.id === "hk-fprop") {
      propertyId = e.target.value;
      render();
    }
    if (e.target.id === "hk-fasg") {
      assigneeId = e.target.value;
      render();
    }
    if (e.target.id === "hk-fstat") {
      status = e.target.value;
      render();
    }
    if (e.target.dataset && e.target.dataset.hkTick) {
      HK.setDone(e.target.dataset.hkTick, e.target.checked, "Mayank Sharma", "");
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "hk-q") {
      q = e.target.value;
      render();
      const box = document.getElementById("hk-q");
      if (box) {
        box.focus();
        box.setSelectionRange(q.length, q.length);
      }
    }
  });

  HK.subscribe(() => {
    if (isOpen() && !editing) render();
    else {
      ensureNav();
      markNav();
    }
  });

  const obs = new MutationObserver(() => {
    ensureNav();
    if (isOpen()) {
      const main = document.querySelector("main");
      const panel = document.getElementById("hk-root");
      if (main && (!panel || panel.parentNode !== main || !panel.querySelector("h1"))) render();
      else markNav();
    }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener(
    "click",
    (e) => {
      const link = e.target.closest("aside a, .logo");
      if (!link || link.dataset.hkNav) return;
      document.body.classList.remove("hk-open");
      const panel = document.getElementById("hk-root");
      if (panel) panel.style.display = "none";
    },
    true
  );
  window.addEventListener("hashchange", () => {
    if (!isOpen()) {
      document.body.classList.remove("hk-open");
      const panel = document.getElementById("hk-root");
      if (panel) panel.style.display = "none";
    }
    render();
  });
  window.addEventListener("load", render);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
