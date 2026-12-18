/* LivEZ shared stay store — owner, resident, and staff apps. */
(function (global) {
  const KEY = "livez:housekeeping:v1";
  const SESSION = "livez:staff-session";
  const CHANNEL = "livez-housekeeping";
  const DB_KEY = "livez:db:v2";
  const listeners = new Set();

  function scrubStoredBrand() {
    const oldNames = [
      [98, 101, 100, 100, 114],
      [109, 97, 110, 97, 103, 114],
      [98, 101, 100, 114],
    ].map((codes) => String.fromCharCode.apply(null, codes));
    let names = [];
    try {
      for (let i = 0; i < localStorage.length; i++) names.push(localStorage.key(i));
    } catch (e) {
      return;
    }
    const swap = (value) => {
      let next = value;
      oldNames.forEach((name) => {
        next = next.replace(new RegExp(name, "gi"), "LivEZ");
      });
      return next;
    };
    names.forEach((key) => {
      if (!key) return;
      let raw = "";
      try {
        raw = localStorage.getItem(key) || "";
      } catch (e) {
        return;
      }
      const next = swap(raw);
      const nextKey = swap(key);
      if (next === raw && nextKey === key) return;
      try {
        localStorage.setItem(nextKey, next);
        if (nextKey !== key) localStorage.removeItem(key);
      } catch (e) {}
    });
  }
  scrubStoredBrand();
  let channel = null;
  let dbChannel = null;
  try {
    channel = new BroadcastChannel(CHANNEL);
  } catch (e) {}
  try {
    dbChannel = new BroadcastChannel("livez");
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

  const ROOM_ITEMS = [
    { key: "bed", label: "Bed", charge: 1500 },
    { key: "mattress", label: "Mattress", charge: 2000 },
    { key: "cupboard", label: "Cupboard", charge: 800 },
    { key: "fan", label: "Fan / AC", charge: 1200 },
    { key: "bath", label: "Bathroom fittings", charge: 500 },
    { key: "keys", label: "Keys", charge: 300 },
  ];

  const MENU = {
    0: { breakfast: "Poha and chai", lunch: "Dal, rice, and salad", dinner: "Roti, paneer, and curd" },
    1: { breakfast: "Idli and sambar", lunch: "Rajma chawal", dinner: "Veg pulao and raita" },
    2: { breakfast: "Upma and fruit", lunch: "Chole and rice", dinner: "Roti, mix veg, and dal" },
    3: { breakfast: "Paratha and curd", lunch: "Sambar rice", dinner: "Khichdi and papad" },
    4: { breakfast: "Pongal and chutney", lunch: "Kadhi chawal", dinner: "Roti, aloo gobi, and dal" },
    5: { breakfast: "Bread omelette or poha", lunch: "Veg biryani", dinner: "Roti, chicken curry or paneer" },
    6: { breakfast: "Dosa and sambar", lunch: "Special thali", dinner: "Fried rice and soup" },
  };

  const LIBRARY = [
    {
      id: "monsoon",
      name: "Monsoon readiness",
      blurb: "Drains, terrace, and window seals before heavy rain.",
      tasks: [
        ["Clear terrace drain mouths", "weekly", "Terrace", "p1", "hk2", "Check after every heavy shower."],
        ["Wipe window tracks and seals", "weekly", "Windows & balconies", "p1", "hk1", "Look for seepage on the inner sill."],
        ["Check corridor leak trays", "daily", "Corridors", "p2", "hk3", "Empty trays and note damp patches."],
      ],
    },
    {
      id: "turnaround",
      name: "Room turnaround",
      blurb: "Ready a vacated room for the next resident.",
      tasks: [
        ["Strip and remake the bed", "daily", "Vacant rooms", "p1", "hk1", "Fresh linen, pillow covers, and mattress check."],
        ["Wipe cupboard and fittings", "daily", "Vacant rooms", "p3", "hk4", "Leave the room key with the caretaker."],
      ],
    },
    {
      id: "exam",
      name: "Exam-week quiet round",
      blurb: "A lighter weekly check while residents are studying.",
      tasks: [
        ["Quiet-hours corridor check", "weekly", "Corridors", "p1", "s2", "Note noise after 10 PM."],
        ["Restock study-lounge water", "daily", "Common lounge", "p2", "hk3", ""],
      ],
    },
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
  function uid(prefix) {
    return (prefix || "hk") + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  }
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }
  function rupee(n) {
    return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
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

  function stampOn(h, m) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  }

  function seedCompletions(tasks) {
    const now = new Date();
    const done = {};
    const mark = (id, cadence, by, note, h, m, extra) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return;
      done[id + "|" + periodKey(cadence, now)] = Object.assign(
        {
          at: stampOn(h, m),
          by,
          note: note || "",
          status: "done",
          reason: "",
          proof: "",
          proofTag: "",
          review: "approved",
          reviewNote: "",
        },
        extra || {}
      );
    };
    mark("t1", "daily", "Meena Kulkarni", "Corridors done before breakfast.", 8, 10, { proofTag: "Photo taken" });
    mark("t4", "daily", "Ramesh Pawar", "Wet waste collected.", 7, 40);
    mark("t5", "daily", "Farhan Sheikh", "", 8, 5);
    mark("t7", "daily", "Kavita Jadhav", "", 8, 20);
    mark("t10", "daily", "Anita D’Souza", "", 8, 15);
    mark("t13", "weekly", "Meena Kulkarni", "Linen sent to laundry.", 11, 0);
    mark("t17", "weekly", "Ramesh Pawar", "Tank lid secure.", 10, 30);
    mark("t3", "daily", "Meena Kulkarni", "Fittings wiped.", 9, 5, {
      review: "pending",
      proofTag: "Photo taken",
    });
    mark("t6", "daily", "Meena Kulkarni", "", 9, 20, {
      status: "issue",
      reason: "Geyser not heating",
      review: "pending",
      proofTag: "Photo taken",
    });
    return done;
  }

  function seedPassbook() {
    return [
      { id: "pb1", staffId: "hk1", kind: "given", amount: 2000, note: "Petty cash for cleaning supplies", at: stampOn(8, 0), verified: true },
      { id: "pb2", staffId: "hk1", kind: "expense", amount: 350, note: "Floor cleaner and gloves", at: stampOn(10, 15), verified: false },
      { id: "pb3", staffId: "s2", kind: "handover", amount: 1500, note: "Cash handed to office", at: stampOn(18, 10), verified: true },
      { id: "pb4", staffId: "hk3", kind: "given", amount: 1000, note: "Petty cash for Koramangala", at: stampOn(9, 0), verified: true },
    ];
  }

  function seedCheckins() {
    const day = today();
    return {
      ["hk1|" + day]: { at: stampOn(7, 50), propertyId: "p1" },
      ["s2|" + day]: { at: stampOn(7, 35), propertyId: "p1" },
      ["hk3|" + day]: { at: stampOn(8, 5), propertyId: "p2" },
    };
  }

  function blankItems() {
    return ROOM_ITEMS.map((item) => ({
      key: item.key,
      label: item.label,
      condition: "good",
      note: "",
      charge: item.charge,
    }));
  }

  function readDb() {
    try {
      const db = JSON.parse(localStorage.getItem(DB_KEY) || "null");
      if (db && typeof db === "object") return db;
    } catch (e) {}
    return null;
  }

  function writeDb(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    try {
      global.dispatchEvent(new StorageEvent("storage", { key: DB_KEY }));
    } catch (e) {}
    if (dbChannel) dbChannel.postMessage(1);
    listeners.forEach((fn) => fn(read()));
    return db;
  }

  function ensureCrewInDb() {
    const db = readDb();
    if (!db || !Array.isArray(db.staff)) return db;
    let changed = false;
    CREW.forEach((person) => {
      if (db.staff.some((s) => s.id === person.id)) return;
      db.staff.push({
        id: person.id,
        name: person.name,
        role: person.role,
        phone: "",
        props: [person.propertyId],
      });
      changed = true;
    });
    if (changed) writeDb(db);
    return db;
  }

  function tenants() {
    const db = readDb();
    if (!db || !Array.isArray(db.tenants)) return [];
    return db.tenants.filter((t) => t.status === "Active" || !t.status);
  }

  function tenantById(id) {
    const db = readDb();
    if (!db || !Array.isArray(db.tenants)) return null;
    return db.tenants.find((t) => t.id === id) || null;
  }

  function roomLabel(tenant) {
    if (!tenant) return "";
    const db = readDb();
    const bed = db && Array.isArray(db.beds) ? db.beds.find((b) => b.id === tenant.bedId) : null;
    if (bed && bed.roomId) return bed.roomId;
    return tenant.bedId || "";
  }

  function hydrate(state) {
    let changed = false;
    if (!Array.isArray(state.crew) || !state.crew.length) {
      state.crew = CREW;
      changed = true;
    }
    if (!state.completions) {
      state.completions = {};
      changed = true;
    }
    Object.keys(state.completions).forEach((k) => {
      const c = state.completions[k];
      if (!c || typeof c !== "object") return;
      if (!c.status) {
        c.status = "done";
        changed = true;
      }
      if (!c.review) {
        c.review = "approved";
        changed = true;
      }
      if (c.reason == null) c.reason = "";
      if (c.proof == null) c.proof = "";
      if (c.proofTag == null) c.proofTag = "";
      if (c.reviewNote == null) c.reviewNote = "";
    });
    if (!state.checkins) {
      state.checkins = seedCheckins();
      changed = true;
    }
    if (!Array.isArray(state.passbook)) {
      state.passbook = seedPassbook();
      changed = true;
    }
    if (!state.meals) {
      state.meals = {};
      changed = true;
    }
    if (!Array.isArray(state.gate)) {
      state.gate = [];
      changed = true;
    }
    if (!Array.isArray(state.inspections)) {
      state.inspections = [];
      changed = true;
    }
    if (!state.seededStay) {
      const list = tenants();
      const priya = list.find((t) => t.name === "Priya Iyer") || list[0];
      const other = list.find((t) => priya && t.id !== priya.id && t.propertyId === "p1") || list[1];
      if (priya) {
        const items = blankItems();
        state.inspections.push({
          id: "in1",
          tenantId: priya.id,
          tenantName: priya.name,
          propertyId: priya.propertyId || "p1",
          room: roomLabel(priya) || "201",
          kind: "move-in",
          items,
          deposit: priya.deposit || (priya.rent || 0) * 2,
          refundReady: false,
          at: stampOn(11, 0),
        });
        if (!state.gate.length) {
          state.gate.push({
            id: "g1",
            tenantId: priya.id,
            tenantName: priya.name,
            propertyId: priya.propertyId || "p1",
            kind: "late",
            when: today() + " 22:30",
            reason: "College lab running late",
            status: "Pending",
            note: "",
            at: stampOn(16, 20),
          });
        }
        if (!state.meals[priya.id]) {
          state.meals[priya.id] = { breakfast: true, lunch: true, dinner: true };
        }
      }
      if (other) {
        const items = blankItems();
        const mattress = items.find((i) => i.key === "mattress");
        mattress.condition = "damaged";
        mattress.note = "Tear near the head";
        const keys = items.find((i) => i.key === "keys");
        keys.condition = "damaged";
        keys.note = "Room key not returned";
        state.inspections.push({
          id: "in2",
          tenantId: other.id,
          tenantName: other.name,
          propertyId: other.propertyId || "p1",
          room: roomLabel(other) || "",
          kind: "move-out",
          items,
          deposit: other.deposit || (other.rent || 0) * 2,
          refundReady: false,
          at: stampOn(12, 30),
        });
      }
      if (priya || other) {
        state.seededStay = true;
        changed = true;
      }
    }
    return changed;
  }

  function emptyState() {
    const tasks = seedTasks();
    const state = {
      v: 1,
      crew: CREW,
      tasks,
      completions: seedCompletions(tasks),
      checkins: seedCheckins(),
      passbook: seedPassbook(),
      meals: {},
      gate: [],
      inspections: [],
      seededStay: false,
    };
    hydrate(state);
    return state;
  }

  function read() {
    let data = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks)) data = parsed;
      }
    } catch (e) {}
    if (!data) data = emptyState();
    const changed = hydrate(data);
    if (changed || !localStorage.getItem(KEY)) {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
      } catch (e) {}
    }
    return data;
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
    const db = readDb();
    if (db && Array.isArray(db.properties) && db.properties.length) {
      return db.properties.map((p) => ({ id: p.id, name: p.name }));
    }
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
    if (!id) return "Unassigned";
    const fromCrew = member(id);
    if (fromCrew) return fromCrew.name;
    const db = readDb();
    const staff = db && Array.isArray(db.staff) ? db.staff.find((s) => s.id === id) : null;
    return (staff && staff.name) || "Unassigned";
  }

  function completion(task, state) {
    state = state || read();
    return state.completions[task.id + "|" + periodKey(task.cadence)] || null;
  }

  function itemState(task, state) {
    const c = completion(task, state);
    if (!c) return "pending";
    if (c.review === "sentback") return "sentback";
    if (c.status === "issue") return "issue";
    if (c.review === "pending") return "awaiting";
    return "done";
  }

  function isDone(task, state) {
    const s = itemState(task, state);
    return s === "done" || s === "awaiting";
  }

  function setDone(taskId, done, by, note) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const key = task.id + "|" + periodKey(task.cadence);
      if (done) {
        const prev = state.completions[key] || {};
        state.completions[key] = {
          at: new Date().toISOString(),
          by: by || "",
          note: note || "",
          status: "done",
          reason: "",
          proof: prev.proof || "",
          proofTag: prev.proofTag || "",
          review: "approved",
          reviewNote: "",
        };
      } else {
        delete state.completions[key];
      }
    });
  }

  function submitItem(taskId, payload) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const key = task.id + "|" + periodKey(task.cadence);
      const status = payload.status === "issue" ? "issue" : "done";
      state.completions[key] = {
        at: new Date().toISOString(),
        by: payload.by || "",
        note: payload.note || "",
        status,
        reason: status === "issue" ? payload.reason || "" : "",
        proof: payload.proof || "",
        proofTag: payload.proofTag || "",
        review: "pending",
        reviewNote: "",
      };
    });
  }

  function clearItem(taskId) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      delete state.completions[task.id + "|" + periodKey(task.cadence)];
    });
  }

  function reviewItem(taskId, decision, comment) {
    return update((state) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const key = task.id + "|" + periodKey(task.cadence);
      const c = state.completions[key];
      if (!c) return;
      c.review = decision === "sentback" ? "sentback" : "approved";
      c.reviewNote = comment || "";
      c.reviewedAt = new Date().toISOString();
    });
  }

  function reviewQueue(state) {
    state = state || read();
    return state.tasks
      .map((task) => ({ task, completion: completion(task, state) }))
      .filter((row) => row.completion && row.completion.review === "pending");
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
        id: uid("t"),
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

  function library() {
    return LIBRARY;
  }

  function applyLibrary(id) {
    const pack = LIBRARY.find((p) => p.id === id);
    if (!pack) return 0;
    let added = 0;
    update((state) => {
      pack.tasks.forEach((r) => {
        const exists = state.tasks.some(
          (t) => t.title === r[0] && t.cadence === r[1] && t.propertyId === r[3]
        );
        if (exists) return;
        state.tasks.push({
          id: uid("t"),
          title: r[0],
          cadence: r[1],
          area: r[2],
          propertyId: r[3],
          assigneeId: r[4],
          notes: r[5] || "",
        });
        added += 1;
      });
    });
    return added;
  }

  function progress(tasks, state) {
    state = state || read();
    const total = tasks.length;
    const done = tasks.filter((t) => isDone(t, state)).length;
    const issues = tasks.filter((t) => itemState(t, state) === "issue").length;
    return { done, total, pending: total - done, issues };
  }

  function track(range, state) {
    state = state || read();
    const cadences = range === "today" ? ["daily"] : range === "week" ? ["daily", "weekly"] : ["daily", "weekly", "monthly"];
    return state.crew.map((person) => {
      const tasks = state.tasks.filter((t) => t.assigneeId === person.id && cadences.includes(t.cadence));
      const stats = progress(tasks, state);
      const check = state.checkins[person.id + "|" + today()] || null;
      return { person, tasks, stats, check };
    });
  }

  function checkIn(staffId, propertyId) {
    return update((state) => {
      state.checkins[staffId + "|" + today()] = {
        at: new Date().toISOString(),
        propertyId: propertyId || "",
      };
    });
  }

  function checkInToday(staffId, state) {
    state = state || read();
    return state.checkins[staffId + "|" + today()] || null;
  }

  function passbookBalance(staffId, state) {
    state = state || read();
    let given = 0;
    let spent = 0;
    let handed = 0;
    state.passbook
      .filter((e) => !staffId || e.staffId === staffId)
      .forEach((e) => {
        if (e.kind === "given") given += Number(e.amount) || 0;
        if (e.kind === "expense") spent += Number(e.amount) || 0;
        if (e.kind === "handover") handed += Number(e.amount) || 0;
      });
    return { given, spent, handed, cash: given - spent - handed };
  }

  function addPassbook(entry) {
    return update((state) => {
      state.passbook.unshift({
        id: uid("pb"),
        staffId: entry.staffId,
        kind: entry.kind,
        amount: Number(entry.amount) || 0,
        note: entry.note || "",
        at: new Date().toISOString(),
        verified: !!entry.verified,
      });
    });
  }

  function verifyPassbook(id) {
    return update((state) => {
      const row = state.passbook.find((e) => e.id === id);
      if (row) row.verified = true;
    });
  }

  function deduction(inspection) {
    if (!inspection || !Array.isArray(inspection.items)) return 0;
    return inspection.items.reduce((sum, item) => {
      if (item.condition !== "damaged") return sum;
      return sum + (Number(item.charge) || 0);
    }, 0);
  }

  function saveInspection(inspection) {
    return update((state) => {
      const existing = state.inspections.find((row) => row.id === inspection.id);
      if (existing) Object.assign(existing, inspection);
      else state.inspections.unshift(inspection);
    });
  }

  function startInspection(tenantId, kind) {
    const tenant = tenantById(tenantId);
    if (!tenant) return null;
    const row = {
      id: uid("in"),
      tenantId: tenant.id,
      tenantName: tenant.name,
      propertyId: tenant.propertyId || "",
      room: roomLabel(tenant),
      kind: kind === "move-out" ? "move-out" : "move-in",
      items: blankItems(),
      deposit: tenant.deposit || (tenant.rent || 0) * 2,
      refundReady: false,
      at: new Date().toISOString(),
    };
    saveInspection(row);
    return row;
  }

  function mealsFor(tenantId, state) {
    state = state || read();
    return state.meals[tenantId] || { breakfast: true, lunch: true, dinner: true };
  }

  function setMeal(tenantId, meal, on) {
    return update((state) => {
      const current = state.meals[tenantId] || { breakfast: true, lunch: true, dinner: true };
      current[meal] = !!on;
      state.meals[tenantId] = current;
    });
  }

  function menuToday() {
    return MENU[new Date().getDay()];
  }

  function menuWeek() {
    return MENU;
  }

  function addGate(req) {
    return update((state) => {
      state.gate.unshift({
        id: uid("g"),
        tenantId: req.tenantId,
        tenantName: req.tenantName,
        propertyId: req.propertyId || "",
        kind: req.kind === "late" ? "late" : "out",
        when: req.when || "",
        reason: req.reason || "",
        status: "Pending",
        note: "",
        at: new Date().toISOString(),
      });
    });
  }

  function decideGate(id, status, note) {
    return update((state) => {
      const row = state.gate.find((g) => g.id === id);
      if (!row) return;
      row.status = status;
      row.note = note || "";
      row.decidedAt = new Date().toISOString();
    });
  }

  function tickets() {
    ensureCrewInDb();
    const db = readDb();
    if (!db || !Array.isArray(db.tickets)) return [];
    return db.tickets.slice();
  }

  function assignTicket(id, staffId) {
    const db = readDb();
    if (!db || !Array.isArray(db.tickets)) return;
    ensureCrewInDb();
    const fresh = readDb();
    const ticket = fresh.tickets.find((t) => t.id === id);
    if (!ticket) return;
    ticket.assignee = staffId || "";
    const name = memberName(staffId);
    const when = new Date().toISOString().slice(0, 16).replace("T", " ");
    ticket.timeline = ticket.timeline || [];
    ticket.timeline.push([staffId ? "Assigned to " + name : "Assignment cleared", when]);
    writeDb(fresh);
  }

  function updateTicket(id, status, by, note) {
    const db = readDb();
    if (!db || !Array.isArray(db.tickets)) return;
    const ticket = db.tickets.find((t) => t.id === id);
    if (!ticket) return;
    const label = status === "Resolved" ? "Resolved" : "In progress";
    ticket.status = label;
    const when = new Date().toISOString().slice(0, 16).replace("T", " ");
    ticket.timeline = ticket.timeline || [];
    ticket.timeline.push([label, when]);
    if (note) {
      ticket.comments = ticket.comments || [];
      ticket.comments.push({ by: by || "Staff", text: note, at: when.slice(0, 10) });
    }
    if (ticket.tenantId && Array.isArray(db.messages)) {
      db.messages.unshift({
        id: uid("m"),
        tenantId: ticket.tenantId,
        text: ticket.title + " is now " + label.toLowerCase() + ".",
        kind: "Complaint",
        at: when,
        read: false,
      });
    }
    writeDb(db);
  }

  function formatWhen(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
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

  function residentId() {
    try {
      return localStorage.getItem("livez:session") || "";
    } catch (e) {
      return "";
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notify() {
    const state = read();
    listeners.forEach((fn) => fn(state));
  }

  if (channel) channel.onmessage = notify;
  if (dbChannel) dbChannel.onmessage = notify;
  global.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === DB_KEY || e.key === null) notify();
  });

  global.LivEZHousekeeping = {
    KEY,
    ROOM_ITEMS,
    read,
    update,
    properties,
    propertyName,
    crew,
    member,
    memberName,
    completion,
    itemState,
    isDone,
    setDone,
    submitItem,
    clearItem,
    reviewItem,
    reviewQueue,
    saveNote,
    addTask,
    editTask,
    deleteTask,
    library,
    applyLibrary,
    progress,
    track,
    checkIn,
    checkInToday,
    passbookBalance,
    addPassbook,
    verifyPassbook,
    deduction,
    saveInspection,
    startInspection,
    tenants,
    tenantById,
    mealsFor,
    setMeal,
    menuToday,
    menuWeek,
    addGate,
    decideGate,
    tickets,
    assignTicket,
    updateTicket,
    ensureCrewInDb,
    rupee,
    formatWhen,
    periodKey,
    today,
    esc,
    getSession,
    setSession,
    residentId,
    subscribe,
  };
})(window);
