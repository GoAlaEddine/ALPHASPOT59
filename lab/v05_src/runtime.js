"use strict";
const $ = (id) => document.getElementById(id);
const PI = Math.PI,
  rad = (degrees) => (degrees * PI) / 180;
const add = (a, b) => a.map((x, i) => x + b[i]),
  sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map((x) => x * s),
  dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const G = config.geometry,
  F = G.front_x,
  B = G.rear_x,
  Z = G.axis_z;
const sides = [-1, 1],
  ids = Object.keys(data),
  meta = {},
  objects = {};
const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const matY = (a) => [
  Math.cos(a),
  0,
  -Math.sin(a),
  0,
  1,
  0,
  Math.sin(a),
  0,
  Math.cos(a),
];
const matX = (a) => [
  1,
  0,
  0,
  0,
  Math.cos(a),
  Math.sin(a),
  0,
  -Math.sin(a),
  Math.cos(a),
];
const rgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
function unpack(encoded, Type) {
  const bytes = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
  return new Type(bytes.buffer);
}
function triangle(list, a, b, c, color) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  for (const point of [a, b, c]) list.push(...point, ...n, ...color);
}
function paintedBox(id, x, y, z, l, w, h, hex) {
  const points = [],
    color = rgb(hex);
  for (const sz of [-1, 1])
    for (const sy of [-1, 1])
      for (const sx of [-1, 1])
        points.push([x + (sx * l) / 2, y + (sy * w) / 2, z + (sz * h) / 2]);
  for (const [a, b, c, d] of [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ]) {
    triangle(objects[id], points[a], points[b], points[c], color);
    triangle(objects[id], points[a], points[c], points[d], color);
  }
}
for (const id of ids) {
  const part = data[id],
    vertices = unpack(part.v, Int16Array),
    indices = unpack(part.i, Uint16Array);
  meta[id] = part;
  const out = (objects[id] = []),
    color = rgb(part.color);
  const xyz = (i) => [
    vertices[3 * i] / 100,
    vertices[3 * i + 1] / 100,
    vertices[3 * i + 2] / 100,
  ];
  for (let n = 0; n < indices.length; n += 3)
    triangle(
      out,
      xyz(indices[n]),
      xyz(indices[n + 1]),
      xyz(indices[n + 2]),
      color,
    );
}
// Painted panel lines and nose marks serve as orientation cues. Bounds checks use the CAD solids.
for (let x = -22; x <= 22; x += 3)
  paintedBox("solar", x - 1, 0, 73.905, 0.13, 25, 0.01, "#5c7185");
for (const s of sides)
  for (let i = 0; i < 2; i++)
    paintedBox("head", 59.005, s * (5 + i * 5), 54, 0.01, 1.8, 3.7, "#384446");
paintedBox("head", 59.005, 0, 47, 0.01, 16, 1.8, "#384446");
ids.push("floor");
meta.floor = {
  kind: "floor",
  name: "Reference grid",
  center: [0, 0, -6],
  ex: [0, 0, 0],
  side: 0,
  group: "fixed",
};
objects.floor = [];
paintedBox("floor", 0, 0, -6.5, 155, 108, 0.5, "#e5edeb");
for (let x = -70; x <= 70; x += 10)
  paintedBox("floor", x, 0, -6.23, 0.16, 108, 0.02, "#bdcecf");
for (let y = -50; y <= 50; y += 10)
  paintedBox("floor", 0, y, -6.23, 155, 0.16, 0.02, "#bdcecf");

const state = {
  phase: 0,
  rpm: 15,
  dir: 1,
  playing: false,
  mode: "stock",
  side: -1,
  mod: "guide",
  command: 0,
  amount: config.guide_study.trial_offset,
  selection: "rod-1",
  inspectMode: "assembly",
  explode: 0,
  labels: true,
  ground: true,
  caps: true,
  case: true,
  mark: false,
  overlay: true,
  hidden: new Set(),
  pair: null,
};
const panes = {
  stock: { canvas: $("stockCanvas"), az: -52, el: 20, zoom: 1 },
  mod: { canvas: $("modCanvas"), az: -82, el: 12, zoom: 1 },
  inspect: { canvas: $("inspectCanvas"), az: -62, el: 19, zoom: 1 },
};
let dirty = true,
  last = performance.now(),
  frames = 0;
function solve(side, phase, shift = 0, g = G) {
  if (side !== -1 && side !== 1) throw Error("Unknown side");
  const a = rad(phase + (side === 1 ? g.left_phase_deg : 0));
  const p = [
    g.front_x + g.crank * Math.cos(a),
    g.axis_z + g.crank * Math.sin(a),
  ];
  const b = [g.rear_x, g.axis_z + g.rear_height],
    guide = [g.front_x, g.axis_z + g.guide_height + shift];
  const length = side === 1 ? g.rod_left : g.rod_right,
    h = g.rocker;
  if (Math.min(length, h, g.crank, g.guide_r, g.slot_r) <= 0)
    throw Error("Non-positive linkage dimension");
  const [dx, dz] = sub(p, b),
    D = Math.hypot(dx, dz);
  if (!(Math.abs(length - h) < D && D < length + h))
    throw Error("Rear linkage unreachable or at toggle");
  const along = (h * h - length * length + D * D) / (2 * D),
    height = Math.sqrt((h - along) * (h + along));
  const q = [
    b[0] + (along * dx + height * dz) / D,
    b[1] + (along * dz - height * dx) / D,
  ];
  const [gx, gz] = sub(guide, p),
    dist = Math.hypot(gx, gz);
  if (dist <= 1e-10) throw Error("Front leg orientation undefined");
  const theta = Math.atan2(gx, gz),
    rear = Math.atan2(b[0] - q[0], b[1] - q[1]);
  const foot = (j, t) => [
    j[0] + g.foot_x * Math.cos(t) + g.foot_z * Math.sin(t),
    side * g.leg_y,
    j[1] - g.foot_x * Math.sin(t) + g.foot_z * Math.cos(t),
  ];
  return {
    a,
    p,
    q,
    b,
    g: guide,
    theta,
    rear,
    rodA: -Math.atan2(p[1] - q[1], p[0] - q[0]),
    dist,
    gap:
      g.slot_r -
      g.guide_r -
      Math.max(0, Math.abs(dist - g.slot_center) - g.slot_half_straight),
    rodError: Math.abs(Math.hypot(...sub(p, q)) - length),
    rockerError: Math.abs(Math.hypot(...sub(q, b)) - h),
    footF: foot(p, theta),
    footR: foot(q, rear),
  };
}
function excursion(side) {
  return state.mod === "guide" ? side * state.command * state.amount : 0;
}
function minimumGap(shift) {
  const spacing = Math.abs(G.guide_height + shift);
  const end = Math.max(
    Math.abs(Math.abs(spacing - G.crank) - G.slot_center),
    Math.abs(spacing + G.crank - G.slot_center),
  );
  return G.slot_r - G.guide_r - Math.max(0, end - G.slot_half_straight);
}
function model(kind) {
  return Object.fromEntries(
    sides.map((s) => [
      s,
      solve(s, state.phase, kind === "mod" ? excursion(s) : 0),
    ]),
  );
}
function xf(id, poses, kind) {
  const part = meta[id],
    v = poses[part.side],
    k = part.group;
  let origin = [0, 0, 0],
    offset = [0, 0, 0],
    rotation = identity;
  if (["fl", "fc", "rl", "rc", "rod", "rpin"].includes(k)) {
    const front = k === "fl" || k === "fc",
      rod = k === "rod" || k === "rpin",
      x = front ? F : B,
      point = front ? v.p : v.q;
    origin = [x, 0, Z];
    offset = [point[0] - x, 0, point[1] - Z];
    rotation = matY(front ? v.theta : rod ? v.rodA : v.rear);
  } else if (k === "fp" || k === "crank") {
    origin = [F, 0, Z];
    rotation = matY(-v.a);
  } else if (k === "input" || k === "output") {
    origin = [F, 0, Z];
    rotation = (k === "input" ? matX : matY)(-rad(state.phase));
  } else if ((k === "fg" || k === "shoe") && kind === "mod")
    offset = [0, 0, excursion(part.side)];
  if (kind === "inspect" && ["assembly", "all"].includes(state.inspectMode))
    offset = add(offset, mul(part.ex, state.explode / 100));
  return { origin, offset, rotation };
}
function apply(point, t) {
  const [x, y, z] = sub(point, t.origin),
    m = t.rotation;
  return add(
    add(
      [
        m[0] * x + m[3] * y + m[6] * z,
        m[1] * x + m[4] * y + m[7] * z,
        m[2] * x + m[5] * y + m[8] * z,
      ],
      t.origin,
    ),
    t.offset,
  );
}
function visible(id, kind) {
  const p = meta[id],
    k = p.kind;
  if (kind === "mod") {
    if (p.side !== state.side) return false;
    const groups = ["fl", "fp", "fg", "crank", "rod"];
    return (
      groups.includes(p.group) ||
      (state.mod === "guide"
        ? ["carrier", "shoe"].includes(p.group)
        : p.group === "frontplate")
    );
  }
  if (k === "study") return false;
  if (kind === "inspect") {
    if (state.inspectMode === "pair")
      return !!state.pair && state.pair.ids.includes(id);
    if (k === "floor" || state.hidden.has(id)) return false;
    if (state.inspectMode === "solo") return id === state.selection;
    if (state.inspectMode === "all") return true;
    return ["drive", "rod", "pin", "case", "leg", "cap"].includes(k);
  }
  if (k === "floor") return state.ground && state.mode === "stock";
  if ((k === "cap" && !state.caps) || (id === "gearcase" && !state.case))
    return false;
  if (state.mode === "cut")
    return !["body", "power", "cap"].includes(k) || id === "pan";
  if (state.mode === "drive") return ["drive", "rod", "pin", "leg"].includes(k);
  if (state.mode === "joints")
    return ["pin", "leg", "rod"].includes(k) || p.group === "crank";
  return true;
}
function highlightType(id, kind) {
  if (
    kind === "mod" &&
    ["fg", "fl"].includes(meta[id].group) &&
    solve(state.side, state.phase, excursion(state.side)).gap < -1e-9
  )
    return -1;
  if (
    kind === "stock" &&
    state.mark &&
    hitAt(Math.round(state.phase) % 360).has(id)
  )
    return -1;
  if (kind === "inspect" && state.inspectMode === "pair")
    return id === state.pair.ids[0] ? -1 : 1;
  return kind === "inspect" &&
    state.inspectMode !== "solo" &&
    id === state.selection
    ? 1
    : 0;
}
function drawGhost(v, kind, target, r, up, scale, W, H) {
  if (kind !== "mod") return;
  const c = $("ghost"),
    d = Math.min(devicePixelRatio || 1, 1.6);
  c.width = Math.round(W * d);
  c.height = Math.round(H * d);
  const ctx = c.getContext("2d");
  ctx.scale(d, d);
  if (!state.overlay) return;
  const stock = solve(state.side, state.phase),
    y = state.side * G.leg_y;
  const project = (pt) => {
    const p = sub([pt[0], y, pt[1]], target);
    return [W / 2 + dot(p, r) * scale, H / 2 - dot(p, up) * scale];
  };
  const points = [stock.p, stock.g].map(project);
  ctx.strokeStyle = "#284b55";
  ctx.lineWidth = 1.7;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  ctx.lineTo(...points[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const point of points) {
    ctx.beginPath();
    ctx.arc(...point, 3.2, 0, 2 * PI);
    ctx.stroke();
  }
}
/*__RENDERER__*/
const partIds = ids.filter((id) => !["floor", "study"].includes(meta[id].kind));
function opt(select, value, label) {
  const o = document.createElement("option");
  o.value = value;
  o.textContent = label;
  select.append(o);
}
for (const id of partIds) opt($("partSelect"), id, meta[id].name);
const pairs = Object.entries(audit.overlapping_pairs).map(([key, record]) => ({
  ids: key.split(" / "),
  ...record,
}));
pairs.sort((a, b) => b.max_mm3 - a.max_mm3);
for (let i = 0; i < pairs.length; i++)
  opt($("pairs"), i, pairs[i].ids.map((id) => meta[id].name).join(" / "));
state.pair = pairs.find((pair) => pair.ids.includes("bevelOut")) || pairs[0];
$("pairs").value = String(pairs.indexOf(state.pair));
if (!state.pair) {
  $("pairs").disabled = true;
  $("inspectPair").disabled = true;
  $("inspectMode").querySelector('[value="pair"]').disabled = true;
}
const hitCache = new Map();
function hitAt(phase) {
  if (!hitCache.has(phase)) {
    const hit = new Set();
    for (const pair of pairs)
      if (pair.sample_phases_deg.includes(phase))
        for (const id of pair.ids) hit.add(id);
    hitCache.set(phase, hit);
  }
  return hitCache.get(phase);
}
function pairText() {
  const p = state.pair,
    sample = Math.round(state.phase) % 360;
  if (!p) return "No intersections in the sampled stock assembly.";
  return (
    p.max_mm3.toFixed(2) +
    " mm³ maximum sampled overlap at " +
    p.worst_sample_deg +
    "°. Present at " +
    p.sample_phases_deg.length +
    " of " +
    audit.phases_deg.length +
    " stock poses. Nearest inspected pose (" +
    sample +
    "°) " +
    (p.sample_phases_deg.includes(sample)
      ? "has positive volume."
      : "has no reported overlap.") +
    " These are estimated surface and mounting envelopes."
  );
}
function select(id) {
  if (!partIds.includes(id)) return;
  state.selection = id;
  $("partSelect").value = id;
  if (state.inspectMode === "pair" || !visible(id, "inspect")) {
    state.inspectMode = "solo";
    $("inspectMode").value = "solo";
    state.hidden.delete(id);
    panes.inspect.zoom = 1;
  }
  $("partDesc").textContent = meta[id].note;
  document
    .querySelectorAll("[data-part]")
    .forEach((b) => b.classList.toggle("active", b.dataset.part === id));
  dirty = true;
}
let cachedPaths = null;
function paths() {
  const side = state.side,
    shift = excursion(side),
    key = side + "/" + shift;
  if (cachedPaths && cachedPaths.key === key) return cachedPaths;
  const stock = [],
    study = [];
  for (let t = 0; t <= 360; t += 0.5) {
    stock.push(solve(side, t).footF);
    study.push(solve(side, t, shift).footF);
  }
  const xs = study.map((p) => p[0]);
  return (cachedPaths = {
    key,
    stock,
    study,
    span: Math.max(...xs) - Math.min(...xs),
  });
}
function plot() {
  const c = $("plot"),
    w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(w * d);
  c.height = Math.round(h * d);
  const ctx = c.getContext("2d");
  ctx.scale(d, d);
  const { stock, study } = paths(),
    all = stock.concat(study);
  const xs = all.map((p) => p[0] - F),
    zs = all.map((p) => p[2]);
  const xmin = Math.floor(Math.min(...xs) - 1),
    xmax = Math.ceil(Math.max(...xs) + 1);
  const zmin = Math.floor(Math.min(...zs) - 1),
    zmax = Math.ceil(Math.max(...zs) + 1);
  const X = (x) => 43 + ((x - F - xmin) * (w - 57)) / (xmax - xmin),
    Y = (z) => h - 31 - ((z - zmin) * (h - 49)) / (zmax - zmin);
  ctx.fillStyle = "#446263";
  ctx.font = "10px system-ui";
  ctx.fillText("Z (mm)", 2, 12);
  ctx.fillText("X from crank (mm)", Math.max(44, w - 103), h - 2);
  for (let n = 0; n <= 4; n++) {
    const x = xmin + ((xmax - xmin) * n) / 4,
      z = zmin + ((zmax - zmin) * n) / 4;
    ctx.strokeStyle = "#d7e1dc";
    ctx.beginPath();
    ctx.moveTo(43, Y(z));
    ctx.lineTo(w - 14, Y(z));
    ctx.stroke();
    ctx.fillText(z.toFixed(1), 8, Y(z) + 3);
    ctx.fillText(x.toFixed(0), X(x + F) - 5, h - 16);
  }
  for (const [points, color, shift] of [
    [stock, "#6c7779", 0],
    [study, "#008377", excursion(state.side)],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = points === stock ? 3.2 : 1.6;
    ctx.beginPath();
    points.forEach((p, i) =>
      i ? ctx.lineTo(X(p[0]), Y(p[2])) : ctx.moveTo(X(p[0]), Y(p[2])),
    );
    ctx.stroke();
    const p = solve(state.side, state.phase, shift).footF;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(X(p[0]), Y(p[2]), 3, 0, 2 * PI);
    ctx.fill();
  }
}
const mm = (value) => value.toFixed(2) + " mm";
function sync() {
  const stock = solve(state.side, state.phase),
    shift = excursion(state.side),
    mod = solve(state.side, state.phase, shift);
  $("phase").value = state.phase;
  $("phaseVal").textContent = state.phase.toFixed(1) + "°";
  $("rpmVal").textContent = state.rpm + " rpm";
  $("modVal").textContent = mm(state.amount);
  $("shiftVal").textContent = mm(shift);
  $("modGap").textContent = mm(mod.gap);
  $("cycleGap").textContent = mm(minimumGap(shift));
  $("stockGap").textContent = mm(stock.gap);
  $("guideVal").textContent = mm(stock.dist);
  $("errVal").textContent =
    Math.max(stock.rodError, stock.rockerError).toExponential(1) + " mm";
  $("layerGap").textContent = mm(
    G.leg_y - G.leg_thickness / 2 - G.rod_y - G.rod_thickness / 2,
  );
  $("spanVal").textContent = mm(paths().span);
  $("expVal").textContent = state.explode + "%";
  $("play").textContent = state.playing ? "Pause" : "Play";
  $("reverse").textContent =
    state.dir === 1 ? "Reverse playback" : "Forward playback";
  $("pairReport").textContent = pairText();
  $("amount").disabled = state.mod !== "guide";
  const locked = ["solo", "pair"].includes(state.inspectMode);
  $("explode").disabled = locked;
  $("hidePart").disabled =
    state.inspectMode === "pair" || state.hidden.has(state.selection);
  const msg = $("modText"),
    blocked = mod.gap < -1e-9,
    cycleBlocked = minimumGap(shift) < -1e-9;
  msg.className = "note " + (cycleBlocked ? "fail" : "good");
  msg.textContent = blocked
    ? "Guide and leg overlap at this phase. The proposed position binds."
    : cycleBlocked
      ? "The present pose clears. The guide hits a slot end elsewhere in the cycle."
      : "The centred guide clears the slot through this nominal cycle.";
  for (const b of document.querySelectorAll("[data-command]")) {
    b.disabled = state.mod === "stock";
    b.classList.toggle("active", +b.dataset.command === state.command);
  }
  dirty = true;
}
function pauseAt(phase) {
  state.playing = false;
  state.phase = phase;
  sync();
}
$("phase").oninput = (e) => pauseAt(+e.target.value);
$("rpm").oninput = (e) => {
  state.rpm = +e.target.value;
  sync();
};
$("play").onclick = () => {
  state.playing = !state.playing;
  last = performance.now();
  sync();
};
$("step").onclick = () => pauseAt((state.phase + 5) % 360);
$("back").onclick = () => pauseAt((state.phase + 355) % 360);
$("reset").onclick = () => pauseAt(0);
$("reverse").onclick = () => {
  state.dir *= -1;
  sync();
};
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => {
    state.mode = b.dataset.mode;
    for (const mode of document.querySelectorAll("[data-mode]"))
      mode.classList.toggle("active", mode === b);
    dirty = true;
  };
for (const [kind, v] of Object.entries(panes))
  for (const [key, label] of [
    ["iso", "3/4"],
    ["side", "Right"],
    ["left", "Left"],
    ["front", "Front"],
    ["top", "Top"],
    ["under", "Under"],
  ]) {
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset.camera = key;
    b.dataset.pane = kind;
    b.onclick = () => camera(v, key);
    $(kind + "Cameras").append(b);
  }
for (const [id, key] of [
  ["caps", "caps"],
  ["case", "case"],
  ["labels", "labels"],
  ["ground", "ground"],
  ["showHits", "mark"],
  ["overlayFlag", "overlay"],
])
  $(id).onchange = (e) => {
    state[key] = e.target.checked;
    dirty = true;
  };
for (const b of document.querySelectorAll("[data-command]"))
  b.onclick = () => {
    state.command = +b.dataset.command;
    sync();
  };
$("side").onchange = (e) => {
  state.side = +e.target.value;
  panes.mod.az = state.side * 82;
  sync();
};
$("variant").onchange = (e) => {
  state.mod = e.target.value;
  sync();
};
$("amount").max = config.guide_study.explore_max;
$("amount").value = state.amount;
$("amount").oninput = (e) => {
  state.amount = +e.target.value;
  sync();
};
$("inspectMode").onchange = (e) => {
  state.inspectMode = e.target.value;
  panes.inspect.zoom = 1;
  sync();
};
$("explode").oninput = (e) => {
  state.explode = +e.target.value;
  sync();
};
$("partSelect").onchange = (e) => {
  select(e.target.value);
  sync();
};
for (const [button, step] of [
  ["prevPart", -1],
  ["nextPart", 1],
])
  $(button).onclick = () => {
    select(
      partIds[
        (partIds.indexOf(state.selection) + step + partIds.length) %
          partIds.length
      ],
    );
    sync();
  };
$("hidePart").onclick = () => {
  state.hidden.add(state.selection);
  sync();
};
$("restoreParts").onclick = () => {
  state.hidden.clear();
  sync();
};
$("pairs").onchange = (e) => {
  state.pair = pairs[+e.target.value];
  sync();
};
$("inspectPair").onclick = () => {
  state.inspectMode = "pair";
  $("inspectMode").value = "pair";
  panes.inspect.zoom = 1;
  pauseAt(state.pair.worst_sample_deg);
};
for (const id of [
  "motor",
  "motorShaft",
  "bevelIn",
  "bevelOut",
  "axle",
  "crank-1",
  "fp-1",
  "rod-1",
  "rpin-1",
  "fl-1",
  "fg-1",
  "rl-1",
  "rp-1",
]) {
  const b = document.createElement("button");
  b.dataset.part = id;
  b.textContent = meta[id].name;
  b.onclick = () => {
    select(id);
    sync();
  };
  $("chain").append(b);
}
function loop(t) {
  if (state.playing) {
    state.phase =
      (state.phase +
        Math.min(t - last, 70) * state.rpm * 0.006 * state.dir +
        360) %
      360;
    sync();
  }
  last = t;
  if (dirty) {
    for (const kind of Object.keys(panes)) draw(kind);
    plot();
    dirty = false;
    frames++;
  }
  requestAnimationFrame(loop);
}
select(state.selection);
sync();
requestAnimationFrame(loop);
window.lab = {
  state,
  solve,
  model,
  xf,
  apply,
  meta,
  panes,
  objects,
  visible,
  minimumGap,
  highlightType,
  frames: () => frames,
};
