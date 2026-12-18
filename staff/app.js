(function () {
  const HK = window.LivEZHousekeeping;
  const app = document.getElementById("app");
  let tab = "daily";
  let filter = "all";
  let screen = "list";
  let issueFor = "";
  let drafts = {};

  function initials(name) {
    return name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function renderLogin() {
    app.innerHTML = `<div class="page auth">
      <div class="logo">Liv<b>EZ</b></div>
      <h1>Staff checklists</h1>
      <p class="mut">Choose your name to open today’s work, complaints, and the team passbook.</p>
      ${HK.crew()
        .map(
          (c) => `<button class="pick" type="button" data-login="${HK.esc(c.id)}">
            <span class="av">${HK.esc(initials(c.name))}</span>
            <span><b>${HK.esc(c.name)}</b><div class="mut small">${HK.esc(c.role)} · ${HK.esc(HK.propertyName(c.propertyId).replace("LivEZ ", ""))}</div></span>
          </button>`
        )
        .join("")}
    </div>`;
  }

  function bar() {
    return `<nav class="tabbar">
      <button type="button" data-screen="list" class="${screen === "list" ? "on" : ""}"><span>☰</span>Checklists</button>
      <button type="button" data-screen="complaints" class="${screen === "complaints" ? "on" : ""}"><span>⚒</span>Complaints</button>
      <button type="button" data-screen="cash" class="${screen === "cash" ? "on" : ""}"><span>₹</span>Passbook</button>
    </nav>`;
  }

  function statusLabel(st) {
    if (st === "done") return "Approved";
    if (st === "awaiting") return "Sent for review";
    if (st === "issue") return "Issue reported";
    if (st === "sentback") return "Sent back";
    return "Open";
  }

  function renderList(person) {
    const state = HK.read();
    const mine = state.tasks.filter((t) => t.assigneeId === person.id && t.cadence === tab);
    const stats = HK.progress(mine, state);
    const list = mine.filter((t) => {
      const st = HK.itemState(t, state);
      if (filter === "pending") return st === "pending" || st === "sentback";
      if (filter === "done") return st === "done" || st === "awaiting";
      if (filter === "issue") return st === "issue";
      return true;
    });
    const check = HK.checkInToday(person.id, state);
    const pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
    app.innerHTML = `<div class="page hasbar">
      <div class="hello">
        <div>
          <div class="logo">Liv<b>EZ</b></div>
          <div class="mut small">${HK.esc(person.name)} · ${HK.esc(person.role)}</div>
        </div>
        <button class="btn ghost sm" type="button" data-switch>Switch</button>
      </div>
      <div class="card">
        ${
          check
            ? `<span class="badge ok">Checked in at ${HK.esc(HK.propertyName(check.propertyId).replace("LivEZ ", ""))}</span>
               <div class="mut small">${HK.esc(HK.formatWhen(check.at))}</div>`
            : `<b>Property check-in</b>
               <p class="mut small" style="margin:0">Mark yourself in when you reach the property.</p>
               <button class="btn" type="button" data-checkin>Check in</button>`
        }
      </div>
      <div class="card">
        <div class="row"><span class="mut small">${tab[0].toUpperCase() + tab.slice(1)} progress</span><b>${stats.done} of ${stats.total} completed</b></div>
        <div class="meter"><div style="width:${pct}%"></div></div>
      </div>
      <div class="seg">
        ${["daily", "weekly", "monthly"].map((c) => `<button type="button" data-tab="${c}" class="${tab === c ? "on" : ""}">${c[0].toUpperCase() + c.slice(1)}</button>`).join("")}
      </div>
      <div class="chips">
        ${[["all", "All"], ["pending", "Open"], ["done", "Done"], ["issue", "Issues"]]
          .map(([id, label]) => `<button type="button" data-filter="${id}" class="${filter === id ? "on" : ""}">${label}</button>`)
          .join("")}
      </div>
      <div class="card">
        ${
          list.length
            ? list
                .map((t) => {
                  const c = HK.completion(t, state);
                  const st = HK.itemState(t, state);
                  const draft = drafts[t.id] || {};
                  return `<div class="item ${st === "done" || st === "awaiting" ? "done" : ""}">
                    <div style="flex:1;min-width:0">
                      <div class="row"><b>${HK.esc(t.title)}</b><span class="mut small">${statusLabel(st)}</span></div>
                      <div class="mut small">${HK.esc(t.area)} · ${HK.esc(HK.propertyName(t.propertyId).replace("LivEZ ", ""))}</div>
                      ${t.notes ? `<div class="mut small">${HK.esc(t.notes)}</div>` : ""}
                      ${c && c.reason ? `<div class="small">Issue: ${HK.esc(c.reason)}</div>` : ""}
                      ${c && c.reviewNote ? `<div class="small">Owner: ${HK.esc(c.reviewNote)}</div>` : ""}
                      ${c && c.proof ? `<img class="proof" alt="Proof photo" src="${c.proof}">` : c && c.proofTag ? `<div class="mut small">${HK.esc(c.proofTag)}</div>` : ""}
                      ${
                        st === "done"
                          ? ""
                          : `<div class="acts">
                              <button class="btn sm" type="button" data-done="${HK.esc(t.id)}">Done</button>
                              <button class="btn ghost sm" type="button" data-issue="${HK.esc(t.id)}">Issue / Not done</button>
                            </div>
                            <div class="acts">
                              <label class="btn ghost sm file">Photo proof<input type="file" accept="image/*" capture="environment" data-photo="${HK.esc(t.id)}"></label>
                              <button class="btn ghost sm" type="button" data-tag="${HK.esc(t.id)}">Photo taken</button>
                            </div>
                            ${draft.proofTag ? `<div class="mut small">${HK.esc(draft.proofTag)}</div>` : ""}
                            ${
                              issueFor === t.id
                                ? `<textarea data-reason="${HK.esc(t.id)}" placeholder="What is the issue? e.g. Geyser not heating">${HK.esc(draft.reason || "")}</textarea>
                                   <button class="btn sm" type="button" data-save-issue="${HK.esc(t.id)}">Save issue</button>`
                                : ""
                            }`
                      }
                    </div>
                  </div>`;
                })
                .join("")
            : `<div class="empty">${filter === "done" ? "No completed tasks in this list yet." : filter === "pending" ? "Nothing open. Nice work." : "No tasks assigned for this schedule."}</div>`
        }
      </div>
    </div>${bar()}`;
  }

  function renderComplaints(person) {
    const list = HK.tickets().filter((t) => t.assignee === person.id);
    app.innerHTML = `<div class="page hasbar">
      <div class="hello">
        <div><div class="logo">Liv<b>EZ</b></div><h2>Complaints</h2></div>
        <button class="btn ghost sm" type="button" data-switch>Switch</button>
      </div>
      ${
        list.length
          ? list
              .map((t) => {
                const tenant = HK.tenantById(t.tenantId);
                return `<div class="card">
                  <div class="row"><b>${HK.esc(t.title)}</b><span class="mut small">${HK.esc(t.status)}</span></div>
                  <div class="mut small">${HK.esc(t.id)} · ${HK.esc((tenant && tenant.name) || "Resident")}</div>
                  <p class="mut small" style="margin:0">${HK.esc(t.desc || "No description")}</p>
                  <textarea data-cnote="${HK.esc(t.id)}" placeholder="Short update for the resident"></textarea>
                  <div class="acts">
                    <button class="btn ghost sm" type="button" data-cstat="${HK.esc(t.id)}" data-next="In progress">In progress</button>
                    <button class="btn sm" type="button" data-cstat="${HK.esc(t.id)}" data-next="Resolved">Resolved</button>
                  </div>
                </div>`;
              })
              .join("")
          : `<div class="card empty">No complaints assigned to you.</div>`
      }
    </div>${bar()}`;
  }

  function renderCash(person) {
    const state = HK.read();
    const bal = HK.passbookBalance(person.id, state);
    const rows = state.passbook.filter((e) => e.staffId === person.id);
    app.innerHTML = `<div class="page hasbar">
      <div class="hello">
        <div><div class="logo">Liv<b>EZ</b></div><h2>Passbook</h2></div>
        <button class="btn ghost sm" type="button" data-switch>Switch</button>
      </div>
      <div class="card">
        <span class="mut small">Cash in hand</span>
        <div class="big">${HK.rupee(bal.cash)}</div>
        <div class="mut small">Given ${HK.rupee(bal.given)} · Spent ${HK.rupee(bal.spent)} · Handed over ${HK.rupee(bal.handed)}</div>
      </div>
      <div class="card">
        <b>Log an expense</b>
        <input id="cash-amt" type="number" min="1" placeholder="Amount">
        <input id="cash-note" placeholder="What was it for?">
        <button class="btn" type="button" data-expense>Save expense</button>
        <b>Hand cash back</b>
        <input id="hand-amt" type="number" min="1" placeholder="Amount">
        <button class="btn ghost" type="button" data-hand>Record handover</button>
      </div>
      ${rows
        .map((e) => {
          const label = e.kind === "given" ? "Petty cash given" : e.kind === "expense" ? "Expense" : "Cash handover";
          return `<div class="card">
            <div class="row"><b>${label}</b><b>${HK.rupee(e.amount)}</b></div>
            <div class="mut small">${HK.esc(e.note || "")} · ${HK.esc(HK.formatWhen(e.at))}</div>
            <span class="mut small">${e.verified ? "Verified" : "Waiting for office check"}</span>
          </div>`;
        })
        .join("")}
    </div>${bar()}`;
  }

  function render() {
    const person = HK.getSession();
    if (!person) return renderLogin();
    if (screen === "complaints") return renderComplaints(person);
    if (screen === "cash") return renderCash(person);
    renderList(person);
  }

  function draft(id) {
    drafts[id] = drafts[id] || { proof: "", proofTag: "", reason: "" };
    return drafts[id];
  }

  app.addEventListener("click", (e) => {
    const login = e.target.closest("[data-login]");
    if (login) {
      const person = HK.member(login.dataset.login);
      if (person) HK.setSession(person);
      screen = "list";
      return render();
    }
    if (e.target.closest("[data-switch]")) {
      HK.setSession(null);
      return render();
    }
    const screenBtn = e.target.closest("[data-screen]");
    if (screenBtn) {
      screen = screenBtn.dataset.screen;
      return render();
    }
    const tabBtn = e.target.closest("[data-tab]");
    if (tabBtn) {
      tab = tabBtn.dataset.tab;
      return render();
    }
    const filterBtn = e.target.closest("[data-filter]");
    if (filterBtn) {
      filter = filterBtn.dataset.filter;
      return render();
    }
    const person = HK.getSession();
    if (!person) return;
    if (e.target.closest("[data-checkin]")) {
      HK.checkIn(person.id, person.propertyId);
      return;
    }
    const done = e.target.closest("[data-done]");
    if (done) {
      const d = draft(done.dataset.done);
      HK.submitItem(done.dataset.done, { status: "done", by: person.name, proof: d.proof, proofTag: d.proofTag });
      return;
    }
    const issue = e.target.closest("[data-issue]");
    if (issue) {
      issueFor = issue.dataset.issue;
      return render();
    }
    const saveIssue = e.target.closest("[data-save-issue]");
    if (saveIssue) {
      const box = app.querySelector(`[data-reason="${saveIssue.dataset.saveIssue}"]`);
      const reason = box ? box.value.trim() : "";
      if (!reason) {
        if (box) box.focus();
        return;
      }
      const d = draft(saveIssue.dataset.saveIssue);
      HK.submitItem(saveIssue.dataset.saveIssue, {
        status: "issue",
        by: person.name,
        reason,
        proof: d.proof,
        proofTag: d.proofTag,
      });
      issueFor = "";
      return;
    }
    const tag = e.target.closest("[data-tag]");
    if (tag) {
      draft(tag.dataset.tag).proofTag = "Photo taken";
      return render();
    }
    const stat = e.target.closest("[data-cstat]");
    if (stat) {
      const noteEl = app.querySelector(`[data-cnote="${stat.dataset.cstat}"]`);
      HK.updateTicket(stat.dataset.cstat, stat.dataset.next, person.name, noteEl ? noteEl.value.trim() : "");
      return;
    }
    if (e.target.closest("[data-expense]")) {
      const amount = Number(document.getElementById("cash-amt").value);
      if (!amount) return;
      HK.addPassbook({
        staffId: person.id,
        kind: "expense",
        amount,
        note: document.getElementById("cash-note").value.trim(),
        verified: false,
      });
      return;
    }
    if (e.target.closest("[data-hand]")) {
      const amount = Number(document.getElementById("hand-amt").value);
      if (!amount) return;
      HK.addPassbook({
        staffId: person.id,
        kind: "handover",
        amount,
        note: "Cash handed to office",
        verified: false,
      });
    }
  });

  app.addEventListener("change", (e) => {
    const id = e.target.dataset && e.target.dataset.photo;
    if (!id || !e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const d = draft(id);
      const url = String(reader.result || "");
      if (url.length < 90000) d.proof = url;
      d.proofTag = "Photo attached";
      render();
    };
    reader.readAsDataURL(file);
  });

  app.addEventListener("input", (e) => {
    const id = e.target.dataset && e.target.dataset.reason;
    if (!id) return;
    draft(id).reason = e.target.value;
  });

  HK.subscribe(() => {
    if (issueFor && document.activeElement && document.activeElement.dataset.reason) return;
    render();
  });
  render();
})();
