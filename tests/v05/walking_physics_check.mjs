import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const runtime = read('lab/v05_src/runtime.js');
const vector = runtime.slice(0, runtime.indexOf('const sides ='));
const gait = runtime.slice(runtime.indexOf('function solve('), runtime.indexOf('function excursion('));
const { WalkPhysics, FLOORS, WALK_RPM, FIXED_STEP, G, solve, qRotate } = runInNewContext(
  'const config = ' + read('cad/v05/estimated.json') + '\n' + vector + gait +
  read('lab/walk_src/physics.js') +
  '\n({ WalkPhysics, FLOORS, WALK_RPM, FIXED_STEP, G, solve, qRotate });',
);
const signedDelta = (now, before) => ((now - before + 540) % 360) - 180;

function stepFor(sim, command, seconds) {
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) sim.step(command, WALK_RPM);
}

function trial(command, floor = FLOORS.smooth, moving = false) {
  const sim = new WalkPhysics(G, solve);
  sim.floor = floor;
  stepFor(sim, 'stop', 1);
  if (moving) stepFor(sim, 'forward', 3);
  const origin = sim.pos, heading = sim.heading();
  let contacts = 0, slips = 0;
  const steps = (moving ? 9 : 12) / FIXED_STEP;
  for (let i = 0; i < steps; i++) {
    sim.step(command, WALK_RPM);
    for (const c of sim.contact) {
      assert(c.force[2] >= 0);
      assert(Math.hypot(...c.force.slice(0, 2)) <= floor.grip * c.force[2] + 1e-8);
      if (c.foot !== 'body') { contacts++; slips += c.slip ? 1 : 0; }
    }
    assert(qRotate(sim.q, [0, 0, 1])[2] > .9, 'body remains upright');
  }
  return {
    sim,
    forwardMm: (sim.pos[0] - origin[0]) * 1000,
    heading: signedDelta(sim.heading(), heading),
    slipRate: slips / contacts,
  };
}

const forward = trial('forward'), left = trial('left'), right = trial('right');
assert(forward.forwardMm > 240 && Math.abs(forward.heading) < 4);
assert(left.heading > 8 && right.heading < -6);
assert(left.sim.shift < 0 && right.sim.shift > 0);
assert(trial('left', FLOORS.smooth, true).heading > 3);
assert(trial('right', FLOORS.smooth, true).heading < -3);
assert(trial('forward', FLOORS.slick).slipRate > forward.slipRate + .1);

const zeroGrip = trial('left', { grip: 0, slide: 0 });
assert(Math.hypot(...zeroGrip.sim.v.slice(0, 2)) < 1e-10);
assert(Math.hypot(...zeroGrip.sim.pos.slice(0, 2)) < 1e-10);

stepFor(forward.sim, 'stop', 1.25);
assert(Math.abs(forward.sim.motor) < .001);
assert(Math.hypot(...forward.sim.v.slice(0, 2)) < .003);

const row = ({ forwardMm, heading, slipRate }) => ({
  forwardMm: Number(forwardMm.toFixed(1)),
  headingDegrees: Number(heading.toFixed(1)),
  slipFraction: Number(slipRate.toFixed(2)),
});
console.log(JSON.stringify({ forward: row(forward), left: row(left), right: row(right) }, null, 2));
