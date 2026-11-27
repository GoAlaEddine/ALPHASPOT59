// Metres, seconds, kilograms and newtons. CAD points are converted from mm.
const FIXED_STEP = 1 / 480;
const WALK_RPM = 60;
const BODY = Object.freeze({
  mass: 0.13,
  centre: [0, 0, 0.043],
  size: [0.124, 0.059, 0.075],
  gravity: 9.81,
  soleHalfLength: 2.65,
  soleHalfWidth: 2.4,
  normalStiffness: 710,
  normalDamping: 2.3,
  shearStiffness: 390,
  shearDamping: 0.75,
  guideTravel: 0.4,
});
const FLOORS = Object.freeze({
  smooth: { name: "Smooth floor", grip: 0.56, slide: 0.44 },
  mat: { name: "Rubber mat", grip: 0.85, slide: 0.62 },
  slick: { name: "Low grip", grip: 0.16, slide: 0.12 },
});
const SIDES = [1, -1];
const CONTACT_CORNERS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const BODY_STOP_POINTS = [
  [-30, -17, 33], [-30, 17, 33], [28, -17, 33], [28, 17, 33],
  [-24, -13, 73], [-24, 13, 73], [22, -13, 73], [22, 13, 73],
  [55, -14, 42], [55, 14, 42], [55, -14, 62], [55, 14, 62],
];
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const deg = (a) => a * 180 / Math.PI;
const wrapPhase = (a) => ((a % 360) + 360) % 360;

function qRotate(q, v) {
  const axis = q.slice(0, 3);
  const t = mul(cross(axis, v), 2);
  return add(v, add(mul(t, q[3]), cross(axis, t)));
}

function qInverse(q) {
  return [-q[0], -q[1], -q[2], q[3]];
}

function rotateStep(q, omega, dt) {
  const xyz = q.slice(0, 3), speed = dt / 2;
  const delta = add(mul(omega, q[3]), cross(omega, xyz));
  const next = [...add(xyz, mul(delta, speed)), q[3] - speed * dot(omega, xyz)];
  return mul(next, 1 / Math.hypot(...next));
}

class WalkPhysics {
  constructor(geometry, solvePose) {
    this.geometry = geometry;
    this.solvePose = solvePose;
    this.inertia = BODY.size.map((_, i) => {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      return (BODY.mass / 12) * (BODY.size[j] ** 2 + BODY.size[k] ** 2);
    });
    this.reset();
  }

  reset() {
    this.phase = 0;
    this.motor = 0;
    this.shift = 0;
    this.q = [0, 0, 0, 1];
    this.v = [0, 0, 0];
    this.omega = [0, 0, 0];
    this.poses = this.solve();
    this.pads = this.solePoints(this.poses);
    this.pos = [0, 0, -Math.min(...this.pads.map((point) => point.local[2])) + 0.0002];
    this.anchors = this.pads.map(() => null);
    this.contact = [];
    this.floor = FLOORS.smooth;
  }

  solve() {
    return Object.fromEntries(SIDES.map((side) => [
      side, this.solvePose(side, this.phase, side * this.shift),
    ]));
  }

  solePoints(poses) {
    const g = this.geometry, points = [];
    for (const side of SIDES) {
      const p = poses[side];
      for (const [foot, joint, angle] of [
        ["front", p.p, p.theta],
        ["rear", p.q, p.rear],
      ]) {
        const c = Math.cos(angle), s = Math.sin(angle);
        for (const [cornerX, cornerY] of CONTACT_CORNERS) {
          const x = g.foot_x + cornerX * BODY.soleHalfLength;
          const z = g.foot_z;
          const cad = [joint[0] + x * c + z * s, side * g.leg_y + cornerY * BODY.soleHalfWidth,
            joint[1] - x * s + z * c];
          points.push({ side, foot, local: this.toLocal(cad) });
        }
      }
    }
    for (const point of BODY_STOP_POINTS) points.push({ side: 0, foot: "body", local: this.toLocal(point) });
    return points;
  }

  toLocal(cad) {
    return sub(mul(cad, 0.001), BODY.centre);
  }

  world(cad) {
    return add(this.pos, qRotate(this.q, this.toLocal(cad)));
  }

  heading() {
    const forward = qRotate(this.q, [1, 0, 0]);
    return deg(Math.atan2(forward[1], forward[0]));
  }

  advanceDrive(command, rpm, dt) {
    const steer = command === "left" ? 1 : command === "right" ? -1 : 0;
    const moving = command !== "stop";
    // At the reference speed and grip the contact model turns toward the
    // lowered guide. The button selects a guide position, never a yaw force.
    const targetShift = moving ? -steer * BODY.guideTravel : this.shift;
    this.shift += clamp(targetShift - this.shift, -1.8 * dt, 1.8 * dt);
    const target = moving ? rpm * 6 : 0;
    this.motor += (target - this.motor) * (1 - Math.exp(-dt / 0.075));
    this.phase = wrapPhase(this.phase + this.motor * dt);
  }

  contactForce(i, p, velocity, floor) {
    if (p[2] >= 0) {
      this.anchors[i] = null;
      return null;
    }
    const normal = Math.max(0, -BODY.normalStiffness * p[2] - BODY.normalDamping * velocity[2]);
    if (normal <= 0) {
      this.anchors[i] = null;
      return null;
    }
    const anchor = this.anchors[i] ?? p.slice(0, 2);
    const k = BODY.shearStiffness, c = BODY.shearDamping;
    let x = k * (anchor[0] - p[0]) - c * velocity[0];
    let y = k * (anchor[1] - p[1]) - c * velocity[1];
    const demand = Math.hypot(x, y);
    const slip = demand > floor.grip * normal;
    if (slip) {
      const speed = Math.hypot(velocity[0], velocity[1]);
      const cap = floor.slide * normal;
      if (speed > 0.0004) {
        x = -cap * velocity[0] / speed;
        y = -cap * velocity[1] / speed;
      } else {
        x *= cap / demand;
        y *= cap / demand;
      }
      this.anchors[i] = [p[0] + (x + c * velocity[0]) / k, p[1] + (y + c * velocity[1]) / k];
    } else {
      this.anchors[i] = anchor;
    }
    return { force: [x, y, normal], slip };
  }

  step(command, rpm, dt = FIXED_STEP) {
    this.advanceDrive(command, rpm, dt);
    const previous = this.pads;
    this.poses = this.solve();
    this.pads = this.solePoints(this.poses);
    let total = [0, 0, -BODY.mass * BODY.gravity];
    let torque = [0, 0, 0];
    this.contact = [];
    for (const [i, point] of this.pads.entries()) {
      const arm = qRotate(this.q, point.local);
      const p = add(this.pos, arm);
      const localVelocity = mul(sub(point.local, previous[i].local), 1 / dt);
      const velocity = add(add(this.v, cross(this.omega, arm)), qRotate(this.q, localVelocity));
      const patch = this.contactForce(i, p, velocity, this.floor);
      if (!patch) continue;
      total = add(total, patch.force);
      torque = add(torque, cross(arm, patch.force));
      this.contact.push({ side: point.side, foot: point.foot, p, ...patch });
    }
    const inverse = qInverse(this.q);
    const omegaB = qRotate(inverse, this.omega);
    const momentum = omegaB.map((value, i) => value * this.inertia[i]);
    const torqueB = sub(qRotate(inverse, torque), cross(omegaB, momentum));
    const alphaB = torqueB.map((value, i) => value / this.inertia[i]);
    this.omega = add(this.omega, mul(qRotate(this.q, alphaB), dt));
    this.v = add(this.v, mul(total, dt / BODY.mass));
    this.q = rotateStep(this.q, this.omega, dt);
    this.pos = add(this.pos, mul(this.v, dt));
  }
}
