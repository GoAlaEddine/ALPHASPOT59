const state = { command: 1, phase: 0, playing: false, mode: "hips", shell: false };
const amount = config.guide_study.trial_offset;
const accent = { 1: "#08776c", "-1": "#ac4e25" };
const excursion = (side) => side * state.command * amount;
const feet = new Map();
const solveAtPhase = () => Object.fromEntries(
  sides.map((side) => [side, solve(side, state.phase, excursion(side))]),
);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const views = Object.fromEntries([
  ["left", 1, 81, 10],
  ["right", -1, -81, 10],
  ["robot", 0, -39, 23],
].map(([name, side, az, el]) => [name, {
  name, side, az, el, zoom: 1, home: { az, el, zoom: 1 },
  canvas: $(name + "Canvas"), overlay: $(name + "Overlay"),
}]));
const hipGroups = new Set(["fl", "fp", "fg", "crank", "carrier", "shoe"]);

function visible(id, kind) {
  const part = meta[id];
  const view = views[kind];
  if (view.side) return part.side === view.side && hipGroups.has(part.group);
  if (id.startsWith("frontplate") || id.startsWith("fc")) return false;
  if (id === "floor" || id === "head" || id === "pan") return true;
  return state.shell || !["body", "power", "cap"].includes(part.kind);
}

function pathFor(side, shift) {
  const key = side + ":" + shift;
  if (feet.has(key)) return feet.get(key);
  const points = [];
  for (let i = 0; i <= 720; i++) points.push(solve(side, i / 2, shift).footF);
  const xs = points.map((p) => p[0]);
  const track = { points, span: Math.max(...xs) - Math.min(...xs) };
  feet.set(key, track);
  return track;
}

function drawTracks(view, M, width, height, dpr, project) {
  const canvas = view.overlay;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const trackSides = view.side ? [view.side] : sides;
  for (const side of trackSides) {
    const shift = excursion(side);
    if (shift !== 0) drawPath(ctx, pathFor(side, 0).points, project, "#5e7068", [4, 4], 1.25);
    drawPath(ctx, pathFor(side, shift).points, project, accent[side], [], 2);
    const [x, y] = project(M[side].footF);
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, 2 * PI);
    ctx.fillStyle = accent[side];
    ctx.fill();
    ctx.strokeStyle = "#fffdf6";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (!view.side) return;
  const side = view.side;
  const [gx, gz] = M[side].g;
  const [x, y] = project([gx, side * (G.leg_y + G.leg_thickness / 2), gz]);
  drawGuideLabel(ctx, x, y, width, height, accent[side]);
}

function drawPath(ctx, points, project, color, dash, width) {
  ctx.beginPath();
  points.forEach((point, index) => {
    const [x, y] = project(point);
    if (index) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawGuideLabel(ctx, x, y, width, height, color) {
  if (x < 7 || y < 14 || x > width - 7 || y > height - 7) return;
  ctx.font = "600 12px system-ui";
  const label = "Guide pin";
  const tw = ctx.measureText(label).width;
  const tx = x + tw + 38 < width ? x + 28 : Math.max(5, x - tw - 28);
  const ty = Math.max(14, y - 13);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx > x ? tx - 3 : tx + tw + 3, ty - 3);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#eef1ea";
  ctx.fillRect(tx - 2, ty - 12, tw + 4, 15);
  ctx.fillStyle = color;
  ctx.fillText(label, tx, ty);
}

function draw(view, M) {
  const c = view.canvas, gl = view.gl;
  const width = c.clientWidth, height = c.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.7);
  const w = Math.round(width * dpr), h = Math.round(height * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const a = rad(view.az), e = rad(view.el);
  const f = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
  const r = unit(cross([0, 0, 1], f)), up = cross(f, r);
  const target = view.side ? [F + 3, view.side * G.leg_y, Z - 15] : [0, 0, 34];
  const scale = view.zoom * (view.side
    ? Math.min(width / 43, height / 65)
    : Math.min(width / 153, height / 101));
  const project = (p) => {
    const delta = sub(p, target);
    return [width / 2 + scale * dot(delta, r), height / 2 - scale * dot(delta, up)];
  };
  if (gl) drawWebGL(view, M, target, scale, r, up, f, width, height);
  else software(view, view.name, M, target, scale, r, up, f, width, height);
  drawTracks(view, M, width, height, dpr, project);
}

function drawWebGL(view, M, target, scale, right, up, forward, width, height) {
  const { gl, u, a, mesh, canvas } = view;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(238 / 255, 241 / 255, 234 / 255, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  for (const [name, value] of Object.entries({ right, up, forward, target, eye: forward })) {
    gl.uniform3fv(u[name], value);
  }
  gl.uniform2f(u.scale, 2 * scale / width, 2 * scale / height);
  for (const id of ids) {
    if (!visible(id, view.name)) continue;
    const t = xf(id, M);
    gl.uniform3fv(u.origin, t.origin);
    gl.uniform3fv(u.offset, t.offset);
    gl.uniformMatrix3fv(u.rotation, false, t.rotation);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh[id].b);
    gl.vertexAttribPointer(a.p, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(a.n, 3, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(a.c, 3, gl.FLOAT, false, 36, 24);
    gl.drawArrays(gl.TRIANGLES, 0, mesh[id].count);
  }
}

let frame = null, frameTime = null;
function invalidate() {
  if (frame === null) frame = requestAnimationFrame(tick);
}

function tick(now) {
  frame = null;
  if (state.playing && frameTime !== null) {
    state.phase = (state.phase + Math.min(now - frameTime, 60) * 0.09) % 360;
  }
  frameTime = state.playing ? now : null;
  const pose = solveAtPhase();
  if (state.mode === "hips") {
    draw(views.left, pose);
    draw(views.right, pose);
  } else {
    draw(views.robot, pose);
  }
  $("phase").value = Math.round(state.phase);
  $("phaseValue").value = Math.round(state.phase) + "°";
  if (state.playing) invalidate();
}

function bindCamera(view) {
  const pointers = new Map();
  const canvas = view.canvas;
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const oldDistance = distance();
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      view.az -= (e.clientX - prev[0]) * 0.48;
      view.el = clamp(view.el + (e.clientY - prev[1]) * 0.48, -84, 84);
    } else if (pointers.size === 2 && oldDistance > 0) {
      view.zoom = clamp(view.zoom * distance() / oldDistance, 0.65, 2.6);
    }
    invalidate();
  });
  canvas.addEventListener("lostpointercapture", (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.001), 0.65, 2.6);
    invalidate();
  }, { passive: false });
  new ResizeObserver(invalidate).observe(canvas);
}

function setPlaying(value) {
  state.playing = value;
  frameTime = null;
  $("play").textContent = value ? "Pause" : "Play cycle";
  $("play").setAttribute("aria-pressed", value);
  invalidate();
}

const commands = [...document.querySelectorAll("[data-command]")];
function showCommand() {
  for (const b of commands) b.setAttribute("aria-pressed", Number(b.dataset.command) === state.command);
  for (const name of ["left", "right"]) {
    const side = views[name].side, shift = excursion(side);
    const label = shift === 0 ? "Guide centered" :
      "Guide " + (shift > 0 ? "↑ " : "↓ ") + Math.abs(shift).toFixed(2) + " mm";
    $(name + "Shift").value = label;
    $(name + "Span").value = pathFor(side, shift).span.toFixed(2) + " mm";
  }
  $("status").textContent = "Left foot sweep " + $("leftSpan").value + ". Right foot sweep " + $("rightSpan").value + ".";
  invalidate();
}

for (const v of Object.values(views)) { init(v); bindCamera(v); }
for (const button of commands) {
  button.addEventListener("click", () => {
    state.command = Number(button.dataset.command);
    showCommand();
  });
}
const viewButtons = [...document.querySelectorAll("[data-view]")];
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    state.mode = button.dataset.view;
    for (const b of viewButtons) b.setAttribute("aria-pressed", b === button);
    $("hips").hidden = state.mode !== "hips";
    $("robot").hidden = state.mode !== "robot";
    invalidate();
  });
}
$("play").addEventListener("click", () => setPlaying(!state.playing));
$("phase").addEventListener("input", (e) => {
  state.phase = Number(e.currentTarget.value);
  setPlaying(false);
});
$("resetCamera").addEventListener("click", () => {
  for (const v of Object.values(views)) Object.assign(v, v.home);
  invalidate();
});
$("shell").addEventListener("change", (e) => {
  state.shell = e.currentTarget.checked;
  invalidate();
});
showCommand();
