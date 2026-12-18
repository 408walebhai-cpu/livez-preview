(function () {
  const HK = window.LivEZHousekeeping;
  if (!HK) return;

  const SECTIONS = [
    { hash: "#/housekeeping", label: "Housekeeping", icon: "☰" },
    { hash: "#/complaints", label: "Assign complaints", icon: "⚒" },
    { hash: "#/handover", label: "Room handover", icon: "▣" },
    { hash: "#/passbook", label: "Team passbook", icon: "₹" },
    { hash: "#/hostel", label: "Hostel desk", icon: "⌂" },
  ];

  let hkView = "track";
  let trackRange = "today";
  let tab = "daily";
  let q = "";
  let propertyId = "";
  let assigneeId = "";
  let status = "";
  let editing = null;
  let sendBackId = "";
  let inspectionId = "";
  let root = null;

  function section() {
    const hash = location.hash || "";
    return SECTIONS.find((s) => hash === s.hash || hash.indexOf(s.hash + "?") === 0) || null;
  }
  function isOpen() {
    return !!section();
  }

  function ensureNav() {
    const nav = document.querySelector("aside nav");
    if (!nav) return;
    SECTIONS.forEach((item) => {
      if (nav.querySelector('[data-hk-nav="' + item.hash + '"]')) return;
      const a = document.createElement("a");
      a.href = item.hash;
      a.dataset.hkNav = item.hash;
      a.innerHTML = '<span class="ni">' + item.icon + "</span>" + item.label;
      const placed = [...nav.querySelectorAll("a[data-hk-nav]")];
      const anchor = placed.length
        ? placed[placed.length - 1]
        : [...nav.querySelectorAll("a")].find((el) => (el.getAttribute("href") || "").indexOf("/tickets") >= 0);
      if (anchor && anchor.nextSibling) nav.insertBefore(a, anchor.nextSibling);
      else if (anchor) nav.appendChild(a);
      else nav.appendChild(a);
      a.addEventListener("click", (e) => {
        e.preventDefault();
        location.hash = item.hash;
      });
    });
  }

  function markNav() {
    const nav = document.querySelector("aside nav");
    if (!nav) return;
    const open = isOpen();
    const current = section();
    nav.querySelectorAll("a").forEach((el) => {
      if (el.dataset.hkNav) el.classList.toggle("active", !!(current && el.dataset.hkNav === current.hash));
      else if (open) el.classList.remove("active");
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

  function staffOptions(selected, anyone) {
    return (
      (anyone ? '<option value="">Anyone</option>' : '<option value="">Unassigned</option>') +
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

  function badge(state) {
    if (state === "done") return '<span class="badge ok">Done</span>';
    if (state === "awaiting") return '<span class="badge warn">Awaiting review</span>';
    if (state === "issue") return '<span class="badge bad">Issue</span>';
    if (state === "sentback") return '<span class="badge warn">Sent back</span>';
    return '<span class="badge mute">Pending</span>';
  }

  function head(title, sub) {
    return `<div class="hk-mobilebar"><div class="logo">Liv<b>EZ</b></div><a class="hk-stafflink" href="../staff/">Staff app</a></div>
      <div class="row" style="align-items:flex-end;gap:12px;flex-wrap:wrap">
        <div><h1 style="margin:0">${title}</h1><p class="mut" style="margin:6px 0 0">${sub}</p></div>
      </div>`;
  }

  function renderTrack(state) {
    const rows = HK.track(trackRange, state);
    return `${head("Housekeeping", "See how each person is moving through today’s, this week’s, and this month’s work.")}
      <div class="tabs" style="margin:16px 0">
        ${[["today", "Today"], ["week", "This week"], ["month", "This month"]]
          .map(([id, label]) => `<button type="button" data-range="${id}" class="${trackRange === id ? "on" : ""}">${label}</button>`)
          .join("")}
      </div>
      <div class="hk-views tabs" style="margin-bottom:16px">
        ${viewTabs()}
      </div>
      <div class="card" style="padding:0;overflow:auto">
        <table class="hk-table">
          <thead><tr><th>Staff</th><th>Check-in</th><th>Done</th><th>Issues</th><th>Open</th><th>Progress</th></tr></thead>
          <tbody>
            ${rows
              .map((row) => {
                const pct = row.stats.total ? Math.round((row.stats.done / row.stats.total) * 100) : 0;
                return `<tr>
                  <td><b>${HK.esc(row.person.name)}</b><div class="mut small">${HK.esc(row.person.role)} · ${HK.esc(HK.propertyName(row.person.propertyId).replace("LivEZ ", ""))}</div></td>
                  <td>${row.check ? `<span class="badge ok">Checked in</span><div class="mut small">${HK.esc(HK.formatWhen(row.check.at))}</div>` : `<span class="badge mute">Not yet</span>`}</td>
                  <td>${row.stats.done}</td>
                  <td>${row.stats.issues}</td>
                  <td>${row.stats.total - row.stats.done - row.stats.issues}</td>
                  <td><div class="hk-meter"><div style="width:${pct}%"></div></div><div class="mut small">${pct}%</div></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
  }

  function viewTabs() {
    return [
      ["track", "Track"],
      ["lists", "Checklists"],
      ["review", "To Review"],
    ]
      .map(([id, label]) => `<button type="button" data-hkview="${id}" class="${hkView === id ? "on" : ""}">${label}</button>`)
      .join("");
  }

  function filtered(state) {
    return state.tasks.filter((t) => {
      if (t.cadence !== tab) return false;
      if (propertyId && t.propertyId !== propertyId) return false;
      if (assigneeId && t.assigneeId !== assigneeId) return false;
      const st = HK.itemState(t, state);
      if (status === "done" && st !== "done" && st !== "awaiting") return false;
      if (status === "pending" && st !== "pending" && st !== "sentback") return false;
      if (status === "issue" && st !== "issue") return false;
      if (q) {
        const hay = (t.title + " " + t.area + " " + t.notes + " " + HK.memberName(t.assigneeId)).toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function renderLists(state) {
    const list = filtered(state);
    const stats = HK.progress(
      state.tasks.filter((t) => t.cadence === tab),
      state
    );
    return `${head("Housekeeping", "Build daily, weekly, and monthly checklists, or start from a sample library.")}
      <div class="tabs" style="margin:16px 0">${viewTabs()}</div>
      <div class="hk-lib">
        ${HK.library()
          .map(
            (pack) => `<div class="card">
              <b>${HK.esc(pack.name)}</b>
              <p class="mut small" style="margin:0">${HK.esc(pack.blurb)}</p>
              <button class="btn sm" type="button" data-lib="${HK.esc(pack.id)}">Add sample checklist</button>
            </div>`
          )
          .join("")}
      </div>
      <div class="row" style="margin:16px 0;gap:8px;flex-wrap:wrap">
        <div class="tabs">
          ${["daily", "weekly", "monthly"]
            .map((c) => `<button type="button" data-tab="${c}" class="${tab === c ? "on" : ""}">${c[0].toUpperCase() + c.slice(1)}</button>`)
            .join("")}
        </div>
        <button class="btn" type="button" data-hk-new>Add task</button>
      </div>
      <p class="mut small">${stats.done} of ${stats.total} done on this schedule · ${stats.issues} with an issue</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin:12px 0">
        <input id="hk-q" placeholder="Search tasks" value="${HK.esc(q)}" style="min-width:180px">
        <select id="hk-fprop">${propertyOptions(propertyId, "All properties")}</select>
        <select id="hk-fasg">${staffOptions(assigneeId, true)}</select>
        <select id="hk-fstat">
          <option value="">All statuses</option>
          <option value="pending"${status === "pending" ? " selected" : ""}>Open</option>
          <option value="done"${status === "done" ? " selected" : ""}>Done</option>
          <option value="issue"${status === "issue" ? " selected" : ""}>Issue</option>
        </select>
      </div>
      <div class="card" style="padding:0;overflow:auto">
        <table class="hk-table">
          <thead><tr><th></th><th>Task</th><th>Where</th><th>Staff</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map((t) => {
                      const c = HK.completion(t, state);
                      const st = HK.itemState(t, state);
                      return `<tr class="${st === "done" ? "hk-done" : ""}">
                        <td><input class="hk-check" type="checkbox" data-hk-tick="${HK.esc(t.id)}" ${HK.isDone(t, state) ? "checked" : ""}></td>
                        <td><div class="hk-title"><b>${HK.esc(t.title)}</b></div><div class="mut small">${HK.esc(t.notes || "")}</div>${
                          c && c.reason ? `<div class="hk-note mut small">${HK.esc(c.reason)}</div>` : ""
                        }</td>
                        <td>${HK.esc(t.area)}<div class="mut small">${HK.esc(HK.propertyName(t.propertyId).replace("LivEZ ", ""))}</div></td>
                        <td>${HK.esc(HK.memberName(t.assigneeId))}</td>
                        <td>${badge(st)}${c ? `<div class="mut small">${HK.esc(HK.formatWhen(c.at))}</div>` : ""}</td>
                        <td><button class="btn ghost sm" type="button" data-edit="${HK.esc(t.id)}">Edit</button>
                            <button class="btn ghost sm" type="button" data-del="${HK.esc(t.id)}">Delete</button></td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="6" class="hk-empty">No tasks match these filters.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      ${editing ? editor() : ""}`;
  }

  function editor() {
    const t = editing;
    return `<div class="overlay" id="hk-modal"><div class="modal card">
      <h2>${t.id ? "Edit task" : "Add task"}</h2>
      <label>Title<input id="hk-title" value="${HK.esc(t.title || "")}"></label>
      <label>Schedule<select id="hk-cadence">
        ${["daily", "weekly", "monthly"].map((c) => `<option${t.cadence === c ? " selected" : ""}>${c}</option>`).join("")}
      </select></label>
      <label>Area<input id="hk-area" value="${HK.esc(t.area || "")}"></label>
      <label>Property<select id="hk-prop">${propertyOptions(t.propertyId || "p1")}</select></label>
      <label>Assigned to<select id="hk-asg">${staffOptions(t.assigneeId || "", false)}</select></label>
      <label>Notes<textarea id="hk-notes">${HK.esc(t.notes || "")}</textarea></label>
      <div class="row"><button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn" type="button" data-save>Save task</button></div>
    </div></div>`;
  }

  function renderReview(state) {
    const queue = HK.reviewQueue(state);
    return `${head("Housekeeping", "Approve a staff submission, or send it back with a short comment.")}
      <div class="tabs" style="margin:16px 0">${viewTabs()}</div>
      ${
        queue.length
          ? queue
              .map(({ task, completion: c }) => {
                const proof = c.proof
                  ? `<img class="hk-proof" alt="Proof photo" src="${c.proof}">`
                  : c.proofTag
                    ? `<span class="badge info">${HK.esc(c.proofTag)}</span>`
                    : "";
                return `<div class="card" style="margin-bottom:12px">
                  <div class="row"><b>${HK.esc(task.title)}</b>${badge(c.status === "issue" ? "issue" : "awaiting")}</div>
                  <div class="mut small">${HK.esc(c.by || HK.memberName(task.assigneeId))} · ${HK.esc(task.area)} · ${HK.esc(HK.formatWhen(c.at))}</div>
                  ${c.status === "issue" ? `<p style="margin:0"><b>Issue:</b> ${HK.esc(c.reason)}</p>` : ""}
                  ${c.note ? `<p class="mut small" style="margin:0">${HK.esc(c.note)}</p>` : ""}
                  ${proof}
                  ${
                    sendBackId === task.id
                      ? `<textarea id="hk-back" placeholder="What should they fix?"></textarea>
                         <div class="row"><button class="btn ghost sm" type="button" data-cancel-back>Cancel</button>
                         <button class="btn sm" type="button" data-confirm-back="${HK.esc(task.id)}">Send back</button></div>`
                      : `<div class="row" style="justify-content:flex-start">
                           <button class="btn sm" type="button" data-approve="${HK.esc(task.id)}">Approve</button>
                           <button class="btn ghost sm" type="button" data-sendback="${HK.esc(task.id)}">Send back</button>
                         </div>`
                  }
                </div>`;
              })
              .join("")
          : `<div class="card hk-empty">Nothing waiting for review.</div>`
      }`;
  }

  function renderComplaints() {
    const list = HK.tickets();
    return `${head("Assign complaints", "Send an incoming resident complaint to the person who should handle it.")}
      <div class="card" style="padding:0;overflow:auto;margin-top:16px">
        <table class="hk-table">
          <thead><tr><th>Complaint</th><th>Resident</th><th>Status</th><th>Assigned to</th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map((t) => {
                      const tenant = HK.tenantById(t.tenantId);
                      return `<tr>
                        <td><b>${HK.esc(t.title)}</b><div class="mut small">${HK.esc(t.id)} · ${HK.esc(t.category || "")}</div></td>
                        <td>${HK.esc((tenant && tenant.name) || "Resident")}</td>
                        <td><span class="badge ${t.status === "Resolved" || t.status === "Closed" ? "ok" : "warn"}">${HK.esc(t.status)}</span></td>
                        <td><select data-assign="${HK.esc(t.id)}">${staffOptions(t.assignee || "", false)}</select></td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="4" class="hk-empty">No complaints to assign yet.</td></tr>`
            }
          </tbody>
        </table>
      </div>`;
  }

  function renderHandover(state) {
    const current = state.inspections.find((row) => row.id === inspectionId) || state.inspections[0];
    if (current && !inspectionId) inspectionId = current.id;
    const tenants = HK.tenants();
    return `${head("Room handover", "Check the room at move-in and move-out, flag damage, and see the deposit deduction.")}
      <div class="card" style="margin-top:16px">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <select id="hk-tenant">${
            tenants.length
              ? tenants.map((t) => `<option value="${HK.esc(t.id)}">${HK.esc(t.name)}</option>`).join("")
              : `<option value="">Residents will appear here</option>`
          }</select>
          <button class="btn sm" type="button" data-start="move-in">Start move-in</button>
          <button class="btn ghost sm" type="button" data-start="move-out">Start move-out</button>
        </div>
      </div>
      <div class="hk-lib" style="margin-top:12px">
        ${state.inspections
          .map(
            (row) => `<button type="button" class="card hk-pick ${row.id === inspectionId ? "on" : ""}" data-insp="${HK.esc(row.id)}">
              <b>${HK.esc(row.tenantName)}</b>
              <span class="mut small">${row.kind === "move-out" ? "Move-out" : "Move-in"} · ${HK.esc(row.room || "Room")}</span>
            </button>`
          )
          .join("")}
      </div>
      ${current ? inspectionCard(current) : `<div class="card hk-empty" style="margin-top:12px">No room checks yet.</div>`}`;
  }

  function inspectionCard(row) {
    const cut = HK.deduction(row);
    const refund = Math.max(0, (Number(row.deposit) || 0) - cut);
    return `<div class="card" style="margin-top:12px">
      <div class="row"><h2 style="margin:0">${HK.esc(row.tenantName)}</h2><span class="badge info">${row.kind === "move-out" ? "Move-out" : "Move-in"}</span></div>
      <p class="mut small" style="margin:0">${HK.esc(HK.propertyName(row.propertyId))} · ${HK.esc(row.room || "Room")}</p>
      ${row.items
        .map(
          (item) => `<div class="hk-itemrow">
            <div><b>${HK.esc(item.label)}</b><div class="mut small">Charge if damaged ${HK.rupee(item.charge)}</div></div>
            <select data-cond="${HK.esc(row.id)}" data-key="${HK.esc(item.key)}">
              <option value="good"${item.condition === "good" ? " selected" : ""}>Good</option>
              <option value="damaged"${item.condition === "damaged" ? " selected" : ""}>Damaged</option>
            </select>
          </div>`
        )
        .join("")}
      <div class="hk-sum">
        <div><span class="mut small">Deposit</span><b>${HK.rupee(row.deposit)}</b></div>
        <div><span class="mut small">Deduction</span><b>${HK.rupee(cut)}</b></div>
        <div><span class="mut small">Refund</span><b>${HK.rupee(refund)}</b></div>
      </div>
      ${
        row.refundReady
          ? `<span class="badge ok">Deposit refund ready</span>`
          : `<button class="btn" type="button" data-refund="${HK.esc(row.id)}">Mark deposit refund ready</button>`
      }
    </div>`;
  }

  function renderPassbook(state) {
    return `${head("Team passbook", "Petty cash given, expenses logged, and cash handed back to the office.")}
      <div class="card" style="margin-top:16px">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <select id="pb-staff">${staffOptions("hk1", false)}</select>
          <select id="pb-kind">
            <option value="given">Petty cash given</option>
            <option value="expense">Expense logged</option>
            <option value="handover">Cash handover</option>
          </select>
          <input id="pb-amt" type="number" min="1" placeholder="Amount" style="width:120px">
          <input id="pb-note" placeholder="Note" style="min-width:180px">
          <button class="btn sm" type="button" data-pb-add>Add entry</button>
        </div>
      </div>
      <div class="hk-lib" style="margin-top:12px">
        ${HK.crew()
          .map((person) => {
            const bal = HK.passbookBalance(person.id, state);
            return `<div class="card"><b>${HK.esc(person.name)}</b><div class="mut small">Cash in hand ${HK.rupee(bal.cash)}</div><div class="small">Given ${HK.rupee(bal.given)} · Spent ${HK.rupee(bal.spent)} · Handed over ${HK.rupee(bal.handed)}</div></div>`;
          })
          .join("")}
      </div>
      <div class="card" style="padding:0;overflow:auto;margin-top:12px">
        <table class="hk-table">
          <thead><tr><th>When</th><th>Staff</th><th>Entry</th><th>Amount</th><th></th></tr></thead>
          <tbody>
            ${state.passbook
              .map((e) => {
                const label = e.kind === "given" ? "Petty cash given" : e.kind === "expense" ? "Expense" : "Cash handover";
                return `<tr>
                  <td>${HK.esc(HK.formatWhen(e.at))}</td>
                  <td>${HK.esc(HK.memberName(e.staffId))}</td>
                  <td>${label}<div class="mut small">${HK.esc(e.note)}</div></td>
                  <td>${HK.rupee(e.amount)}</td>
                  <td>${e.verified ? `<span class="badge ok">Verified</span>` : `<button class="btn ghost sm" type="button" data-verify="${HK.esc(e.id)}">Verify handover</button>`}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
  }

  function renderHostel(state) {
    const menu = HK.menuToday();
    const pending = state.gate.filter((g) => g.status === "Pending");
    return `${head("Hostel desk", "Today’s mess menu, meal opt-ins, and gate or running-late requests.")}
      <div class="card" style="margin-top:16px">
        <h2 style="margin:0">Today’s mess</h2>
        <p style="margin:0">Breakfast · ${HK.esc(menu.breakfast)}</p>
        <p style="margin:0">Lunch · ${HK.esc(menu.lunch)}</p>
        <p style="margin:0">Dinner · ${HK.esc(menu.dinner)}</p>
      </div>
      <div class="card" style="padding:0;overflow:auto;margin-top:12px">
        <table class="hk-table">
          <thead><tr><th>Resident</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th></tr></thead>
          <tbody>
            ${
              HK.tenants().length
                ? HK.tenants()
                    .slice(0, 12)
                    .map((t) => {
                      const m = HK.mealsFor(t.id, state);
                      return `<tr><td>${HK.esc(t.name)}</td><td>${m.breakfast ? "In" : "Out"}</td><td>${m.lunch ? "In" : "Out"}</td><td>${m.dinner ? "In" : "Out"}</td></tr>`;
                    })
                    .join("")
                : `<tr><td colspan="4" class="hk-empty">Meal choices appear once residents are on the stay list.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <h2 style="margin:18px 0 8px">Gate and running late</h2>
      ${
        state.gate.length
          ? state.gate
              .map(
                (g) => `<div class="card" style="margin-bottom:10px">
                  <div class="row"><b>${HK.esc(g.tenantName)}</b><span class="badge ${g.status === "Approved" ? "ok" : g.status === "Rejected" ? "bad" : "warn"}">${HK.esc(g.status)}</span></div>
                  <div class="mut small">${g.kind === "late" ? "Running late" : "Gate pass"} · ${HK.esc(g.when)}</div>
                  <p style="margin:0">${HK.esc(g.reason)}</p>
                  ${
                    g.status === "Pending"
                      ? `<div class="row" style="justify-content:flex-start">
                          <button class="btn sm" type="button" data-gate="${HK.esc(g.id)}" data-dec="Approved">Approve</button>
                          <button class="btn ghost sm" type="button" data-gate="${HK.esc(g.id)}" data-dec="Rejected">Reject</button>
                        </div>`
                      : g.note
                        ? `<p class="mut small" style="margin:0">${HK.esc(g.note)}</p>`
                        : ""
                  }
                </div>`
              )
              .join("")
          : `<div class="card hk-empty">No gate requests yet.</div>`
      }
      ${pending.length ? `<p class="mut small">${pending.length} waiting for a decision.</p>` : ""}`;
  }

  function render() {
    ensureNav();
    const open = isOpen();
    document.body.classList.toggle("hk-open", open);
    const existing = document.getElementById("hk-root");
    if (existing) existing.style.display = open ? "" : "none";
    if (!open) return;
    const panel = ensureRoot();
    if (!panel) return;
    panel.style.display = "";
    markNav();
    const state = HK.read();
    const current = section();
    if (current.hash === "#/housekeeping") {
      panel.innerHTML = hkView === "lists" ? renderLists(state) : hkView === "review" ? renderReview(state) : renderTrack(state);
    } else if (current.hash === "#/complaints") panel.innerHTML = renderComplaints();
    else if (current.hash === "#/handover") panel.innerHTML = renderHandover(state);
    else if (current.hash === "#/passbook") panel.innerHTML = renderPassbook(state);
    else panel.innerHTML = renderHostel(state);
  }

  document.addEventListener("click", (e) => {
    if (!isOpen()) return;
    const view = e.target.closest("[data-hkview]");
    if (view) {
      hkView = view.dataset.hkview;
      return render();
    }
    const range = e.target.closest("[data-range]");
    if (range) {
      trackRange = range.dataset.range;
      return render();
    }
    const tabBtn = e.target.closest("[data-tab]");
    if (tabBtn) {
      tab = tabBtn.dataset.tab;
      return render();
    }
    const lib = e.target.closest("[data-lib]");
    if (lib) {
      HK.applyLibrary(lib.dataset.lib);
      hkView = "lists";
      return render();
    }
    if (e.target.closest("[data-hk-new]")) {
      editing = { cadence: tab, propertyId: propertyId || "p1", assigneeId: "", title: "", area: "", notes: "" };
      return render();
    }
    const edit = e.target.closest("[data-edit]");
    if (edit) {
      editing = Object.assign({}, HK.read().tasks.find((t) => t.id === edit.dataset.edit));
      return render();
    }
    const del = e.target.closest("[data-del]");
    if (del) {
      HK.deleteTask(del.dataset.del);
      return;
    }
    if (e.target.closest("[data-cancel]")) {
      editing = null;
      return render();
    }
    if (e.target.closest("[data-save]")) {
      const data = {
        title: document.getElementById("hk-title").value.trim(),
        cadence: document.getElementById("hk-cadence").value,
        area: document.getElementById("hk-area").value.trim() || "General",
        propertyId: document.getElementById("hk-prop").value,
        assigneeId: document.getElementById("hk-asg").value,
        notes: document.getElementById("hk-notes").value.trim(),
      };
      if (!data.title) return;
      if (editing.id) HK.editTask(editing.id, data);
      else HK.addTask(data);
      tab = data.cadence;
      editing = null;
      render();
      return;
    }
    const approve = e.target.closest("[data-approve]");
    if (approve) {
      HK.reviewItem(approve.dataset.approve, "approved", "");
      return;
    }
    const back = e.target.closest("[data-sendback]");
    if (back) {
      sendBackId = back.dataset.sendback;
      return render();
    }
    if (e.target.closest("[data-cancel-back]")) {
      sendBackId = "";
      return render();
    }
    const confirm = e.target.closest("[data-confirm-back]");
    if (confirm) {
      const box = document.getElementById("hk-back");
      const comment = box ? box.value.trim() : "";
      if (!comment) return;
      sendBackId = "";
      HK.reviewItem(confirm.dataset.confirmBack, "sentback", comment);
      render();
      return;
    }
    const start = e.target.closest("[data-start]");
    if (start) {
      const sel = document.getElementById("hk-tenant");
      if (sel && sel.value) {
        const row = HK.startInspection(sel.value, start.dataset.start);
        if (row) inspectionId = row.id;
      }
      return;
    }
    const insp = e.target.closest("[data-insp]");
    if (insp) {
      inspectionId = insp.dataset.insp;
      return render();
    }
    const refund = e.target.closest("[data-refund]");
    if (refund) {
      const row = HK.read().inspections.find((r) => r.id === refund.dataset.refund);
      if (row) {
        row.refundReady = true;
        HK.saveInspection(row);
      }
      return;
    }
    if (e.target.closest("[data-pb-add]")) {
      const amount = Number(document.getElementById("pb-amt").value);
      if (!amount) return;
      HK.addPassbook({
        staffId: document.getElementById("pb-staff").value,
        kind: document.getElementById("pb-kind").value,
        amount,
        note: document.getElementById("pb-note").value.trim(),
        verified: document.getElementById("pb-kind").value !== "handover",
      });
      return;
    }
    const verify = e.target.closest("[data-verify]");
    if (verify) {
      HK.verifyPassbook(verify.dataset.verify);
      return;
    }
    const gate = e.target.closest("[data-gate]");
    if (gate) {
      HK.decideGate(gate.dataset.gate, gate.dataset.dec, "");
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
    if (e.target.dataset && e.target.dataset.assign) {
      HK.assignTicket(e.target.dataset.assign, e.target.value);
    }
    if (e.target.dataset && e.target.dataset.cond) {
      const state = HK.read();
      const row = state.inspections.find((r) => r.id === e.target.dataset.cond);
      if (!row) return;
      const item = row.items.find((i) => i.key === e.target.dataset.key);
      if (item) item.condition = e.target.value;
      row.refundReady = false;
      HK.saveInspection(row);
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
    if (isOpen() && !editing && !sendBackId) render();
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
