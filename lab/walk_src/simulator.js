const robot = new WalkPhysics(G, solve);
const state = { phase: 0, command: "stop", running: false, settling: 0, rate: 2 };
const excursion = (side) => side * robot.shift;
const scene = {
  canvas: $("scene"),
  overlay: $("overlay"),
  az: -48,
  el: 27,
  zoom: 1,
  anchor: null,
};
const cameraPresets = {
  follow: { az: -48, el: 27, zoom: 1 },
  fixed: { az: -83, el: 63, zoom: .53 },
  overhead: { az: -90, el: 89.5, zoom: 0.91 },
};
const surfaces = { smooth: "#e8eee5", mat: "#d7e5d8", slick: "#e0eaf0" };
const presets = [...document.querySelectorAll("[data-camera]")];
const commands = [...document.querySelectorAll("[data-command]")];
const names = { forward: "Walking forward", left: "Left command", right: "Right command", stop: "Standing" };
let trail = [], startPosition = [0, 0], referenceHeading = 0, elapsed = 0, nextTrace = 0, speed = 0;
let basis = identity, offset = [0, 0, 0], tile = [0, 0, 0];
let pending = null, previousFrame = null, accumulator = 0;

// The grid repeats every 100 mm. Its world coordinates are independent of the dog.
objects.floor = [];
paintedBox("floor", 0, 0, -0.55, 900, 900, 1.1, "#dce8dc");
for (let i = -440; i <= 440; i += 20) {
  const color = i % 100 === 0 ? "#a7bdb0" : "#c0d1c3";
  const width = i % 100 === 0 ? 0.46 : 0.27;
  paintedBox("floor", i, 0, 0.027, width, 900, 0.04, color);
  paintedBox("floor", 0, i, 0.029, 900, width, 0.04, color);
}

function visible(id) {
  // The adjustable plates occupy the stock front supports and the hip caps
  // are lifted off so the guide mounts remain visible.
  return !id.startsWith("frontplate") && !id.startsWith("fc");
}

function matrixApply(m, [x, y, z]) {
  return [
    m[0] * x + m[3] * y + m[6] * z,
    m[1] * x + m[4] * y + m[7] * z,
    m[2] * x + m[5] * y + m[8] * z,
  ];
}

function xf(id, poses) {
  if (id === "floor") return { origin: [0, 0, 0], offset: tile, rotation: identity };
  const local = localPartTransform(id, poses);
  const m = local.rotation;
  const rotation = [0, 3, 6].flatMap((column) => matrixApply(basis, m.slice(column, column + 3)));
  const localOffset = sub(add(local.origin, local.offset), matrixApply(m, local.origin));
  return { origin: [0, 0, 0], offset: add(offset, matrixApply(basis, localOffset)), rotation };
}

function draw() {
  const { canvas, gl } = scene;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  const width = Math.round(w * dpr), height = Math.round(h * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  state.phase = robot.phase;
  basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((axis) => qRotate(robot.q, axis));
  offset = mul(robot.world([0, 0, 0]), 1000);
  const center = scene.anchor ?? mul(robot.pos, 1000);
  tile = [100 * Math.round(center[0] / 100), 100 * Math.round(center[1] / 100), 0];
  const a = rad(scene.az), e = rad(scene.el);
  const f = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
  const right = unit(cross([0, 0, 1], f)), up = cross(f, right);
  const target = [center[0], center[1], scene.el > 70 ? 0 : 32];
  const scale = scene.zoom * Math.min(w / 240, h / 154);
  const project = (p) => {
    const d = sub(p, target);
    return [w / 2 + scale * dot(d, right), h / 2 - scale * dot(d, up)];
  };
  if (gl) drawWebGL(gl, target, scale, right, up, f, w, h);
  else software(scene, "robot", robot.poses, target, scale, right, up, f, w, h);
  drawOverlay(width, height, dpr, project, scale);
}

function drawWebGL(gl, target, scale, right, up, forward, width, height) {
  const { canvas, u, a, mesh } = scene;
  gl.viewport(0, 0, canvas.width, canvas.height);
  const clear = rgb(surfaces[$("floorType").value]);
  gl.clearColor(...clear, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  for (const [name, value] of Object.entries({ right, up, forward, target, eye: forward })) {
    gl.uniform3fv(u[name], value);
  }
  gl.uniform2f(u.scale, 2 * scale / width, 2 * scale / height);
  for (const id of ids) {
    if (!visible(id)) continue;
    const transform = xf(id, robot.poses);
    gl.uniform3fv(u.origin, transform.origin);
    gl.uniform3fv(u.offset, transform.offset);
    gl.uniformMatrix3fv(u.rotation, false, transform.rotation);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh[id].b);
    gl.vertexAttribPointer(a.p, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(a.n, 3, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(a.c, 3, gl.FLOAT, false, 36, 24);
    gl.drawArrays(gl.TRIANGLES, 0, mesh[id].count);
  }
}

function drawOverlay(width, height, dpr, project, scale) {
  const c = scene.overlay;
  if (c.width !== width || c.height !== height) { c.width = width; c.height = height; }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width / dpr, height / dpr);
  ctx.beginPath();
  for (const [i, p] of trail.entries()) {
    const [x, y] = project(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#167364b3";
  ctx.lineWidth = 2;
  ctx.stroke();

  if ($("contacts").checked) {
    for (const patch of robot.contact) {
      if (patch.foot === "body" || patch.force[2] < 0.02) continue;
      const [x, y] = project([patch.p[0] * 1000, patch.p[1] * 1000, 0]);
      ctx.beginPath();
      ctx.arc(x, y, clamp(1.4 + scale * patch.force[2] * 1.75, 2, 5), 0, 2 * PI);
      ctx.fillStyle = patch.slip ? "#b94f24" : "#177766";
      ctx.fill();
      ctx.strokeStyle = "#fffdf4";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  const [x0, y0] = project(mul(robot.world([63, 0, 29]), 1000));
  const [x1, y1] = project(mul(robot.world([74, 0, 29]), 1000));
  const angle = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.moveTo(x1 - 7 * Math.cos(angle + .48), y1 - 7 * Math.sin(angle + .48));
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - 7 * Math.cos(angle - .48), y1 - 7 * Math.sin(angle - .48));
  ctx.strokeStyle = "#154f46";
  ctx.lineWidth = 1.7;
  ctx.stroke();
}

function status() {
  const upright = qRotate(robot.q, [0, 0, 1])[2] > 0.52;
  const motion = Math.abs(robot.motor) > 8;
  const description = !upright ? "Body tipped" : state.command === "stop" && motion ? "Stopping" : names[state.command];
  if ($("status").textContent !== description) $("status").textContent = description;
  $("speed").value = Math.round(speed * 1000) + " mm/s";
  const displacement = Math.hypot(robot.pos[0] - startPosition[0], robot.pos[1] - startPosition[1]);
  $("distance").value = Math.round(displacement * 1000) + " mm";
  $("elapsed").value = elapsed.toFixed(1) + " s";
  const heading = wrapPhase(robot.heading() - referenceHeading + 180) - 180;
  $("heading").value = Math.abs(heading).toFixed(1) + "°" +
    (Math.abs(heading) < .05 ? "" : heading > 0 ? " L" : " R");
  for (const [id, delta] of [["leftGuide", robot.shift], ["rightGuide", -robot.shift]]) {
    const arrow = Math.abs(delta) < .001 ? "" : delta > 0 ? "↑ " : "↓ ";
    $(id).value = arrow + Math.abs(delta).toFixed(2) + " mm";
  }
}

function advance() {
  robot.step(state.command, WALK_RPM);
  elapsed += FIXED_STEP;
  speed += (Math.hypot(robot.v[0], robot.v[1]) - speed) * (1 - Math.exp(-FIXED_STEP / 0.23));
  if (elapsed >= nextTrace) {
    const point = [robot.pos[0] * 1000, robot.pos[1] * 1000, 0.2], last = trail.at(-1);
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) > 2) {
      trail.push(point);
      if (trail.length > 1900) trail.shift();
    }
    nextTrace += 0.06;
  }
  if (state.command === "stop") {
    state.settling -= FIXED_STEP;
    if (state.settling <= 0) state.running = false;
  }
}

function invalidate() {
  if (pending === null) pending = requestAnimationFrame(frame);
}

function frame(stamp) {
  pending = null;
  if (state.running && previousFrame !== null) {
    accumulator += Math.min((stamp - previousFrame) / 1000, 0.055) * state.rate;
    while (accumulator >= FIXED_STEP && state.running) {
      advance();
      accumulator -= FIXED_STEP;
    }
  }
  previousFrame = state.running ? stamp : null;
  draw();
  status();
  if (state.running) invalidate();
}

function command(value) {
  if (value === state.command) return;
  state.command = value;
  state.running = true;
  state.settling = value === "stop" ? 1.25 : 0;
  for (const button of commands) button.setAttribute("aria-pressed", button.dataset.command === value);
  invalidate();
}

function reset() {
  state.command = "stop";
  state.running = false;
  previousFrame = null;
  accumulator = 0;
  robot.reset();
  robot.floor = FLOORS[$("floorType").value];
  for (let i = 0; i < 480; i++) robot.step("stop", WALK_RPM);
  for (const button of commands) button.setAttribute("aria-pressed", button.dataset.command === "stop");
  referenceHeading = robot.heading();
  startPosition = robot.pos.slice(0, 2);
  trail = [[robot.pos[0] * 1000, robot.pos[1] * 1000, 0.2]];
  elapsed = nextTrace = speed = 0;
  if (scene.anchor) setCamera("fixed");
  invalidate();
}

function setCamera(name) {
  Object.assign(scene, cameraPresets[name]);
  if (name === "fixed") {
    const forward = qRotate(robot.q, [1, 0, 0]);
    scene.anchor = add(mul(robot.pos, 1000), mul(forward, 157));
  } else {
    scene.anchor = null;
  }
  for (const button of presets) button.setAttribute("aria-pressed", button.dataset.camera === name);
  invalidate();
}

function bindCamera() {
  const pointers = new Map(), canvas = scene.canvas;
  const pointerDistance = () => {
    const [a, b] = [...pointers.values()];
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId), before = pointerDistance();
    if (!p) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      scene.az -= (e.clientX - p[0]) * .43;
      scene.el = clamp(scene.el + (e.clientY - p[1]) * .43, 7, 89.5);
    } else if (pointers.size === 2 && before > 0) {
      scene.zoom = clamp(scene.zoom * pointerDistance() / before, .48, 2.8);
    }
    invalidate();
  });
  canvas.addEventListener("lostpointercapture", (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    scene.zoom = clamp(scene.zoom * Math.exp(-e.deltaY * .001), .48, 2.8);
    invalidate();
  }, { passive: false });
  for (const button of presets) {
    button.addEventListener("click", () => setCamera(button.dataset.camera));
  }
  new ResizeObserver(invalidate).observe(canvas);
}

init(scene);
bindCamera();
for (const button of commands) button.addEventListener("click", () => command(button.dataset.command));
const keys = {
  w: "forward", arrowup: "forward", a: "left", arrowleft: "left",
  d: "right", arrowright: "right", s: "stop", " ": "stop", arrowdown: "stop",
};
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input,select,textarea")) return;
  if (e.key === " " && state.command === "stop" && e.target.closest("button") && !e.repeat) return;
  const next = keys[e.key.toLowerCase()];
  if (next) { e.preventDefault(); command(next); }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) command("stop");
});
$("floorType").addEventListener("change", (e) => {
  robot.floor = FLOORS[e.currentTarget.value];
  invalidate();
});
$("rate").addEventListener("change", (e) => { state.rate = Number(e.currentTarget.value); });
$("contacts").addEventListener("change", invalidate);
$("reset").addEventListener("click", reset);
reset();
