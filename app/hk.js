/* LivEZ housekeeping store — shared by the owner app and the staff app. */
(function (global) {
  const KEY = "livez:housekeeping:v1";
  const SESSION = "livez:staff-session";
  const CHANNEL = "livez-housekeeping";
  const listeners = new Set();
  let channel = null;
  try {
    channel = new BroadcastChannel(CHANNEL);
  } catch (e) {}

  const CREW = [
    { id: "hk1", name: "Meena Kulkarni", role: "Housekeeper", propertyId: "p1" },
    { id: "hk2", name: "Farhan Sheikh", role: "Gardener", propertyId: "p1" },
    { id: "s2", name: "Ramesh Pawar", role: "Caretaker", propertyId: "p1" },
    { id: "hk3", name: "Kavita Jadhav", role: "Housekeeper", propertyId: "p2" },
    { id: "s3", name: "Lakshmi Hegde", role: "Manager", propertyId: "p2" },
    { id: "hk4", name: "Anita D’Souza", role: "Housekeeper", propertyId: "p3" },
    { id: "s4", name: "Sunita More", role: "Caretaker", propertyId: "p3" },
  ];

  const PROPERTIES = [
    { id: "p1", name: "LivEZ Residence Andheri" },
    { id: "p2", name: "LivEZ Koramangala" },
    { id: "p3", name: "LivEZ Girls Hostel Powai" },
  ];

  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function isoDate(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function today() {
    return isoDate(new Date());
  }
  function weekKey(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day);
    return isoDate(x);
  }
  function monthKey(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1);
  }
  function periodKey(cadence, d) {
    d = d || new Date();
    if (cadence === "weekly") return "W:" + weekKey(d);
    if (cadence === "monthly") return "M:" + monthKey(d);
    return "D:" + isoDate(d);
  }
  function uid() {
    return "hk" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  }
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }

  function seedTasks() {
    const rows = [
      ["Sweep and mop corridors", "daily", "Corridors", "p1", "hk1", "Start from the top floor and work down."],
      ["Room and floor cleaning", "daily", "Resident rooms", "p1", "hk1", "Dust surfaces, sweep, and mop occupied rooms."],
      ["Bathroom sanitization", "daily", "Bathrooms", "p1", "hk1", "Disinfect floors, fittings, and mirrors."],
      ["Garbage disposal", "daily", "Waste room", "p1", "s2", "Empty floor bins and send wet waste out."],
      ["Water garden beds and terrace plants", "daily", "Garden & terrace", "p1", "hk2", "Water before 9 AM."],
      ["Kitchen and pantry wipe-down", "daily", "Kitchen & pantry", "p1", "hk1", "Clear counters and wipe the mess tables."],
      ["Sweep common lounge", "daily", "Common lounge", "p2", "hk3", ""],
      ["Sanitize shared bathrooms", "daily", "Bathrooms", "p2", "hk3", "Restock soap and tissue."],
      ["Collect floor garbage", "daily", "Waste room", "p2", "s3", ""],
      ["Corridor sweeping", "daily", "Corridors", "p3", "hk4", ""],
      ["Bathroom sanitization", "daily", "Bathrooms", "p3", "hk4", ""],
      ["Water courtyard plants", "daily", "Courtyard", "p3", "s4", ""],
      ["Change bedsheets and pillow covers", "weekly", "Resident rooms", "p1", "hk1", "Collect used linen and send for laundry."],
      ["Deep clean bathrooms", "weekly", "Bathrooms", "p1", "hk1", "Descale taps and clean exhausts."],
      ["Clean windows and balcony rails", "weekly", "Windows & balconies", "p1", "hk1", ""],
      ["Weed and trim the garden", "weekly", "Garden", "p1", "hk2", "Clear dry leaves from the walkway."],
      ["Check water tank level and lid", "weekly", "Water tank", "p1", "s2", "Note any leak or unusual smell."],
      ["Laundry run for bed linen", "weekly", "Laundry", "p2", "hk3", ""],
      ["Wash corridor windows", "weekly", "Corridors", "p2", "hk3", ""],
      ["Change bedsheets and pillow covers", "weekly", "Resident rooms", "p3", "hk4", ""],
      ["Garden tidy and watering check", "weekly", "Garden", "p3", "s4", ""],
      ["Kitchen and pantry deep clean", "monthly", "Kitchen & pantry", "p1", "hk1", "Degrease chimney, shelves, and fridge exterior."],
      ["Water tank cleaning", "monthly", "Water tank", "p1", "s2", "Coordinate with residents before shutting supply."],
      ["Pest control check", "monthly", "All floors", "p1", "s2", "Inspect kitchen, waste room, and store."],
      ["Wash curtains and cushion covers", "monthly", "Common areas", "p1", "hk1", ""],
      ["Terrace and drain cleaning", "monthly", "Terrace", "p1", "hk2", "Clear drain mouths before rain."],
      ["Kitchen deep clean", "monthly", "Kitchen & pantry", "p2", "hk3", ""],
      ["Pest control check", "monthly", "All floors", "p2", "s3", ""],
      ["Water tank inspection", "monthly", "Water tank", "p2", "s3", ""],
      ["Kitchen and pantry deep clean", "monthly", "Kitchen & pantry", "p3", "hk4", ""],
      ["Pest control check", "monthly", "All floors", "p3", "s4", ""],
      ["Water tank and overhead line check", "monthly", "Water tank", "p3", "s4", ""],
    ];
    return rows.map((r, i) => ({
      id: "t" + (i + 1),
      title: r[0],
      cadence: r[1],
      area: r[2],
      propertyId: r[3],
      assigneeId: r[4],
      notes: r[5],
    }));
  }

  function seedCompletions(tasks) {
    const now = new Date();
    const done = {};
    const stamp = (h, m) => {
      const d = new Date(now);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    };
    const mark = (id, cadence, by, note, h, m) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return;
      done[id + "|" + periodKey(cadence, now)] = {
        at: stamp(h, m),
        by,
        note: note || "",
      };
    };
    mark("t1", "daily", "Meena Kulkarni", "Corridors done before breakfast.", 8, 10);
    mark("t4", "daily", "Ramesh Pawar", "Wet waste collected.", 7, 40);
    mark("t5", "daily", "Farhan Sheikh", "", 8, 5);
    mark("t7", "daily", "Kavita Jadhav", "", 8, 20);
    mark("t10", "daily", "Anita D’Souza", "", 8, 15);
    mark("t13", "weekly", "Meena Kulkarni", "Linen sent to laundry.", 11, 0);
    mark("t17", "weekly", "Ramesh Pawar", "Tank lid secure.", 10, 30);
    return done;
  }

  function emptyState() {
    const tasks = seedTasks();
    return { v: 1, crew: CREW, tasks, completions: seedCompletions(tasks) };
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.tasks)) {
          if (!Array.isArray(data.crew) || !data.crew.length) data.crew = CREW;
          if (!data.completions) data.completions = {};
          return data;
        }
      }
    } catch (e) {}
    const fresh = emptyState();
    try {
      localStorage.setItem(KEY, JSON.stringify(fresh));
    } catch (e) {}
    return fresh;
  }

  function write(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
    listeners.forEach((fn) => fn(state));
    if (channel) channel.postMessage(1);
    return state;
  }

  function update(mutator) {
    const state = read();
    mutator(state);
    return write(state);
  }

  function properties() {
    try {
      const db = JSON.parse(localStorage.getItem("livez:db:v2") || "null");
      if (db && Array.isArray(db.properties) && db.properties.length) {
        return db.properties.map((p) => ({ id: p.id, name: p.name }));
      }
    } catch (e) {}
    return PROPERTIES.slice();
  }

  function propertyName(id) {
    return (properties().find((p) => p.id === id) || {}).name || "All properties";
  }

  function crew() {
    return read().crew;
  }

  function member(id) {
    return crew().find((c) => c.id === id) || null;
  }

  function memberName(id) {
    return (member(id) || {}).name || "Unassigned";
  }

  function completion(task, state) {
    state = state || read();
    return state.completions[task.id + "|" + periodKey(task.cadence)] || null;
  }

  function isDone(task, state) {
    return !!completion(task, state);
  }

  function setDone(taskId, done, by, note) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const key = task.id + "|" + periodKey(task.cadence);
      if (done) {
        state.completions[key] = {
          at: new Date().toISOString(),
          by: by || "",
          note: note || "",
        };
      } else {
        delete state.completions[key];
      }
    });
  }

  function saveNote(taskId, note) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const key = task.id + "|" + periodKey(task.cadence);
      if (state.completions[key]) state.completions[key].note = note || "";
    });
  }

  function addTask(task) {
    return update((state) => {
      state.tasks.push({
        id: uid(),
        title: task.title,
        cadence: task.cadence,
        area: task.area,
        propertyId: task.propertyId,
        assigneeId: task.assigneeId,
        notes: task.notes || "",
      });
    });
  }

  function editTask(id, patch) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === id);
      if (task) Object.assign(task, patch);
    });
  }

  function deleteTask(id) {
    return update((state) => {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      Object.keys(state.completions).forEach((k) => {
        if (k.startsWith(id + "|")) delete state.completions[k];
      });
    });
  }

  function progress(tasks, state) {
    state = state || read();
    const total = tasks.length;
    const done = tasks.filter((t) => isDone(t, state)).length;
    return { done, total, pending: total - done };
  }

  function formatWhen(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function setSession(person) {
    if (person) localStorage.setItem(SESSION, JSON.stringify(person));
    else localStorage.removeItem(SESSION);
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  if (channel) {
    channel.onmessage = () => {
      const state = read();
      listeners.forEach((fn) => fn(state));
    };
  }
  global.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null) {
      const state = read();
      listeners.forEach((fn) => fn(state));
    }
  });

  global.LivEZHousekeeping = {
    KEY,
    read,
    update,
    properties,
    propertyName,
    crew,
    member,
    memberName,
    completion,
    isDone,
    setDone,
    saveNote,
    addTask,
    editTask,
    deleteTask,
    progress,
    formatWhen,
    periodKey,
    today,
    esc,
    getSession,
    setSession,
    subscribe,
  };
})(window);
