(function () {
  const HK = window.LivEZHousekeeping;
  const app = document.getElementById("app");
  let tab = "daily";
  let filter = "all";
  let draftNotes = {};

  function initials(name) {
    return (name || "")
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function myTasks(state, person) {
    return state.tasks.filter((t) => {
      if (t.cadence !== tab) return false;
      if (person && t.assigneeId && t.assigneeId !== person.id) return false;
      const done = HK.isDone(t, state);
      if (filter === "pending" && done) return false;
      if (filter === "done" && !done) return false;
      return true;
    });
  }

  function renderLogin() {
    const crew = HK.crew();
    app.innerHTML = `<div class="page auth">
      <div class="logo">Liv<b>EZ</b></div>
      <h1>Staff checklists</h1>
      <p class="mut">Pick your name to open today’s housekeeping list.</p>
      <div class="card">
        ${crew
          .map(
            (c) => `<button class="pick" data-login="${HK.esc(c.id)}">
              <span class="av">${HK.esc(initials(c.name))}</span>
              <span><b>${HK.esc(c.name)}</b><div class="mut small">${HK.esc(c.role)} · ${HK.esc(HK.propertyName(c.propertyId).replace("LivEZ ", ""))}</div></span>
            </button>`
          )
          .join("")}
      </div>
    </div>`;
  }

  function renderHome(person) {
    const state = HK.read();
    const mineAll = state.tasks.filter((t) => t.cadence === tab && (!t.assigneeId || t.assigneeId === person.id));
    const prog = HK.progress(mineAll, state);
    const list = myTasks(state, person);
    const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
    app.innerHTML = `<div class="page">
      <div class="hello">
        <div>
          <div class="logo" style="font-size:22px">Liv<b>EZ</b></div>
          <div class="mut small">${HK.esc(person.role)} · ${HK.esc(HK.propertyName(person.propertyId).replace("LivEZ ", ""))}</div>
        </div>
        <button class="btn ghost sm" data-switch>Switch</button>
      </div>
      <div>
        <h2>Hello, ${HK.esc(person.name.split(" ")[0])}</h2>
        <p class="mut small">Tick each task when it is done. Your manager sees the update straight away.</p>
      </div>
      <div class="card">
        <div class="row"><span class="mut small">${tab === "daily" ? "Today" : tab === "weekly" ? "This week" : "This month"}</span><b>${prog.done} of ${prog.total} completed</b></div>
        <div class="meter"><div style="width:${pct}%"></div></div>
      </div>
      <div class="seg">
        <button class="${tab === "daily" ? "on" : ""}" data-tab="daily">Daily</button>
        <button class="${tab === "weekly" ? "on" : ""}" data-tab="weekly">Weekly</button>
        <button class="${tab === "monthly" ? "on" : ""}" data-tab="monthly">Monthly</button>
      </div>
      <div class="chips">
        <button class="${filter === "all" ? "on" : ""}" data-filter="all">All</button>
        <button class="${filter === "pending" ? "on" : ""}" data-filter="pending">Pending</button>
        <button class="${filter === "done" ? "on" : ""}" data-filter="done">Completed</button>
      </div>
      <div class="card">
        ${
          list.length
            ? list
                .map((t) => {
                  const c = HK.completion(t, state);
                  const note = draftNotes[t.id] != null ? draftNotes[t.id] : (c && c.note) || "";
                  return `<div class="item ${c ? "done" : ""}">
                    <input type="checkbox" data-tick="${HK.esc(t.id)}" ${c ? "checked" : ""}>
                    <div style="flex:1;min-width:0">
                      <b>${HK.esc(t.title)}</b>
                      <div class="mut small">${HK.esc(t.area)} · ${HK.esc(HK.propertyName(t.propertyId).replace("LivEZ ", ""))}</div>
                      ${t.notes ? `<div class="mut small">${HK.esc(t.notes)}</div>` : ""}
                      ${c ? `<div class="mut small">Completed ${HK.esc(HK.formatWhen(c.at))}</div>` : ""}
                      <textarea data-note="${HK.esc(t.id)}" placeholder="Add a short note (optional)">${HK.esc(note)}</textarea>
                    </div>
                  </div>`;
                })
                .join("")
            : `<div class="empty">${filter === "done" ? "No completed tasks in this list yet." : filter === "pending" ? "Nothing pending. Nice work." : "No tasks assigned for this schedule."}</div>`
        }
      </div>
    </div>`;
  }

  function render() {
    const person = HK.getSession();
    if (!person) renderLogin();
    else renderHome(person);
  }

  app.addEventListener("click", (e) => {
    const login = e.target.closest("[data-login]");
    if (login) {
      const person = HK.member(login.dataset.login);
      if (person) HK.setSession(person);
      return render();
    }
    if (e.target.closest("[data-switch]")) {
      HK.setSession(null);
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
  });

  app.addEventListener("change", (e) => {
    const id = e.target.dataset && e.target.dataset.tick;
    if (!id) return;
    const person = HK.getSession();
    const noteEl = app.querySelector(`[data-note="${id}"]`);
    const note = noteEl ? noteEl.value.trim() : "";
    HK.setDone(id, e.target.checked, person ? person.name : "", note);
  });

  app.addEventListener("focusout", (e) => {
    const id = e.target.dataset && e.target.dataset.note;
    if (!id) return;
    draftNotes[id] = e.target.value;
    const box = app.querySelector(`[data-tick="${id}"]`);
    if (box && box.checked) HK.saveNote(id, e.target.value.trim());
  });

  HK.subscribe(render);
  render();
})();
