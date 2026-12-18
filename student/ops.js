(function () {
  const HK = window.LivEZHousekeeping;
  if (!HK) return;

  function view() {
    return new URLSearchParams(location.search).get("view") || "";
  }
  function ours() {
    const p = view();
    return p === "mess" || p === "gate";
  }

  function ensureShell() {
    let shell = document.getElementById("lz-ops");
    if (!shell) {
      shell = document.createElement("div");
      shell.id = "lz-ops";
      document.body.appendChild(shell);
    }
    return shell;
  }

  function qr(seed) {
    const n = 21;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    const cells = [];
    for (let i = 0; i < n * n; i++) {
      const x = i % n;
      const y = (i / n) | 0;
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const ring = finder && (x === 0 || y === 0 || x === 6 || y === 6 || x === 14 || x === 20 || y === 14 || y === 20 || (x >= 2 && x <= 4 && y >= 2 && y <= 4) || (x >= 16 && x <= 18 && y >= 2 && y <= 4) || (x >= 2 && x <= 4 && y >= 16 && y <= 18));
      h = Math.imul(h ^ (i + 3), 16777619);
      cells.push(finder ? ring || (x >= 2 && x <= 4 && y >= 2 && y <= 4) : (h >>> 0) % 3 !== 0);
    }
    return `<div class="qr" aria-label="Meal pass">${cells.map((on) => `<i class="${on ? "on" : ""}"></i>`).join("")}</div>`;
  }

  function tiles() {
    const grid = document.querySelector(".tiles");
    if (!grid || grid.querySelector("[data-lz-tile]")) return;
    [
      ["?view=mess", "🍽", "Mess"],
      ["?view=gate", "⇥", "Gate pass"],
    ].forEach(([href, icon, label]) => {
      const a = document.createElement("a");
      a.href = href;
      a.dataset.lzTile = "1";
      a.innerHTML = `<span>${icon}</span>${label}`;
      grid.appendChild(a);
    });
  }

  function resident() {
    const id = HK.residentId();
    return id ? HK.tenantById(id) : null;
  }

  function renderMess(shell, me) {
    const menu = HK.menuToday();
    const meals = HK.mealsFor(me.id);
    const opted = ["breakfast", "lunch", "dinner"].filter((m) => meals[m]);
    shell.innerHTML = `<div class="app"><div class="page">
      <a class="back" href="./">← Home</a>
      <h1>Mess</h1>
      <p class="mut">Today’s menu and your meal pass.</p>
      <div class="card">
        <b>Breakfast</b><span class="mut">${HK.esc(menu.breakfast)}</span>
        <b>Lunch</b><span class="mut">${HK.esc(menu.lunch)}</span>
        <b>Dinner</b><span class="mut">${HK.esc(menu.dinner)}</span>
      </div>
      <div class="card">
        <b>Meals today</b>
        ${["breakfast", "lunch", "dinner"]
          .map(
            (m) => `<button type="button" class="pick ${meals[m] ? "on" : ""}" data-meal="${m}">
              <span><b>${m[0].toUpperCase() + m.slice(1)}</b><div class="mut small">${meals[m] ? "Opted in" : "Opted out"}</div></span>
            </button>`
          )
          .join("")}
      </div>
      <div class="card pass">
        <b>Meal pass</b>
        <div class="mut small">${HK.esc(me.name)} · ${opted.length ? opted.join(", ") : "No meals opted"}</div>
        ${qr(me.id + "|" + HK.today() + "|" + opted.join(","))}
        <div class="mut small">Show this pass at the mess counter.</div>
      </div>
    </div></div>`;
  }

  function renderGate(shell, me) {
    const mine = HK.read().gate.filter((g) => g.tenantId === me.id);
    shell.innerHTML = `<div class="app"><div class="page">
      <a class="back" href="./">← Home</a>
      <h1>Gate pass</h1>
      <p class="mut">Ask to go out, or say you will be running late.</p>
      <div class="card">
        <label>Request
          <select id="gate-kind">
            <option value="out">Going out</option>
            <option value="late">Running late</option>
          </select>
        </label>
        <label>When<input id="gate-when" placeholder="Today, 9:30 PM"></label>
        <label>Reason<textarea id="gate-reason" placeholder="Why you need this"></textarea></label>
        <button class="btn" type="button" data-gate-send>Send request</button>
      </div>
      ${
        mine.length
          ? mine
              .map(
                (g) => `<div class="card">
                  <div class="row"><b>${g.kind === "late" ? "Running late" : "Going out"}</b><span class="mut small">${HK.esc(g.status)}</span></div>
                  <div class="mut small">${HK.esc(g.when)}</div>
                  <p style="margin:0">${HK.esc(g.reason)}</p>
                </div>`
              )
              .join("")
          : `<div class="card mut">No requests yet.</div>`
      }
    </div></div>`;
  }

  function render() {
    tiles();
    const shell = ensureShell();
    const root = document.getElementById("root");
    if (!ours()) {
      shell.hidden = true;
      if (root) root.hidden = false;
      document.body.classList.remove("lz-ops-open");
      return;
    }
    if (root) root.hidden = true;
    shell.hidden = false;
    document.body.classList.add("lz-ops-open");
    const me = resident();
    if (!me) {
      shell.innerHTML = `<div class="app"><div class="page">
        <h1>Sign in first</h1>
        <p class="mut">Open your resident home, then come back to mess or gate pass.</p>
        <a class="btn" href="./#/login">Go to sign in</a>
      </div></div>`;
      return;
    }
    if (view() === "gate") renderGate(shell, me);
    else renderMess(shell, me);
  }

  document.addEventListener("click", (e) => {
    const meal = e.target.closest("[data-meal]");
    if (meal) {
      const me = resident();
      if (!me) return;
      const current = HK.mealsFor(me.id);
      HK.setMeal(me.id, meal.dataset.meal, !current[meal.dataset.meal]);
      return;
    }
    if (e.target.closest("[data-gate-send]")) {
      const me = resident();
      if (!me) return;
      const reason = (document.getElementById("gate-reason") || {}).value || "";
      const when = (document.getElementById("gate-when") || {}).value || "";
      if (!reason.trim() || !when.trim()) return;
      HK.addGate({
        tenantId: me.id,
        tenantName: me.name,
        propertyId: me.propertyId,
        kind: document.getElementById("gate-kind").value,
        when: when.trim(),
        reason: reason.trim(),
      });
    }
  });

  const obs = new MutationObserver(() => {
    tiles();
    if (ours() && resident() && !document.querySelector("#lz-ops h1")) render();
    else if (ours() && resident() && document.getElementById("lz-ops") && document.getElementById("lz-ops").innerText.indexOf("Sign in first") >= 0) render();
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("hashchange", render);
  HK.subscribe(() => {
    if (ours()) render();
    else tiles();
  });
  window.addEventListener("load", render);
  render();
})();
