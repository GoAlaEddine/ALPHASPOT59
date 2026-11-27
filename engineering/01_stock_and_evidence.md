# Stock mechanism, revision history, and evidence

## Reference observations

- Retailer ALPHA 2059: ABS housing, solar or two AAA batteries, cone transmission and connecting rods; nominal envelope ~120 x 60 x 75 mm from prior listing. Dog and cow variants exist. The Spacenet 49 DT lead was not verified as the same mold.
- Abra AK-SOLAR-DOG assembly sheet, visually rechecked on 2026-11-27: sprue contains four curved legs (two have elongated slot/round-hole feature combinations, two have circular openings), four round covers, retaining studs C3, and a drawing of C1/C2 rods attaching on opposite sides of a gearbox. The drawing shows rods with an eye and protruding pin. Solar/battery covers differ. This is a matching-looking kit, not proven identical to the owner's specific product. No exact dimensions or gear tooth counts visible.
- Earlier retailer exploded view and loose-parts photos indicate an enclosed front drive, front/rear body assemblies, rods, leg covers and panel. See source links; earlier PDF is a redraw, not an OEM manual.

## History

| Rev | Scope | Decision |
|---|---|---|
| 01 | Original visual model, two-actuator lifting/turntable concept | Rejected: bulky, excessive additions |
| 02 | Single-servo lateral friction pad/rocker | Rejected: visible and bulky; drag-based turning not validated |
| 03 | More detailed stock joints and three experimental concepts | Visual interpenetrations / inaccuracies reported by owner |
| 04 | Rigid linkage solver; slotted front leg, round-hole rear rocker; three panes | Latest baseline, still estimate; passive sleeve is not active steering |
| Next | Correct stock + compact active steering + ESP32 remote | New direction: printed replacement parts and small extra actuator allowed |

## V04 implementation

Single offline HTML: inline geometry generation (triangles), WebGL and CPU raster fallback, state/controls, rigid transforms, analytic planar solver, foot plot. Main pane: stock/cutaway/drive/joints; lower-left: sleeve/stock/PWM conceptual comparison; lower-right: assembly/full/solo inspection with explode slider. All share phase; cameras independent. Global model is X longitudinal/front positive, Y transverse (right -1, left +1), Z vertical, in mm. `window.lab` exposes solve, sweep, state, meta, panes, objects, xf, model, apply, visible, frames.

Source landmarks: constants `F,B,Z,H,L,R,Y,RY,PR,GR,SR`; `legMesh`, `slotWall`, `beam2`, `bevel` (proxy); `solve(side,phase,bias)`, `checkSweep`, `model`, `xf`, `visible`, `software`, `draw`, `plot`, `sync`. The phase is crank output phase, not rotor RPM. `xf()` places the parts using the solver. `objects` are position/normal/color interleaved vertices.

| Parameter | V04 assumed mm |
|---|---:|
| Front crank axis X (F) | 34 |
| Rear reference X (B) | -36 |
| Crank center Z (Z) | 44 |
| Upper/lower joint center distance (H) | 7 |
| Rod eye center distance (L) | 70 |
| Crank offset (R) | 1.8 |
| Leg lateral position (Y) | 24.2 |
| Rod lateral position (RY) | 19.4 |
| Moving pin radius (PR) | 1.4 |
| Fixed guide radius (GR) | 1.25 |
| Slot half-width radius (SR) | 1.75 |
| Slot straight half-length | 2.15 |
| Left/right offset | 180 degrees (assumed) |

### Solver logic

For each side, P = crank center + R(cos a, sin a), a = common phase + assumed side offset. Bp = fixed rear upper pivot; G = fixed front guide. Q = intersection of a circle centered on Bp with radius H and a circle centered on P with radius L, selecting the lower branch. Q is the rear rod pin. Front leg rotates around P to align slot with G, rear leg around Q so its upper eye meets Bp; rod spans Q–P. For a modified guide, `bias` is an imposed sinusoidal lateral displacement, not a material force. The front pin is shared with the rod eye, rear rod pin rotates with the rod. The assembly topology itself needs physical confirmation.

## Verified numerical baseline (handover re-run)

721 phases at 0.5° spacing × 2 sides × 2 cases = 2,884 evaluations. Maximum closure error 4.2633e-14 mm; stock minimum selected guide gap 0.50 mm; modified case 0.07 mm at 0.25 mm bias; selected rod-eye gap 0.95 mm; conservative rod-web gap 2.05 mm. These are calculations for assumed geometry, NOT manufacturing tolerances or full collision results. Test output is in `tests/analytic_results.json`.

## Audit targets / known limitations

- Front/rear allocation, axes, phase, pin stack-up and slot sizes are hypotheses. Determine from real kit; don't force physical geometry to fit current solver.
- `checkSweep()` checks circle closure and a few analytic 2D gaps. It doesn't check 3D mesh/solid interference, bearings, shoulder spacers, cap retention, housing, gears, wires or moving leg-to-body overlap. Ring/beam pieces intentionally overlap within the same modeled molding and are not Boolean-unioned. Check actual swept solids with a contact whitelist (pin/bore mating is not a collision). Check the upper slot boss and surrounding annulus/web for interference, open profile integrity, shaft engagement and rod/pin layer spacing. Check shell/head/neck fit and battery/solar interference.
- Bevel gears are smooth pitch-cone proxies, not actual meshing tooth shapes; input/output visual speed equal in magnitude is not a measured gear ratio. Motor shaft and bevel axis need physical confirmation. Do not use gear proxy files to print gears.
- `sqrt(max(0,...))` hides infeasible geometry; future solver must explicitly reject invalid triangle/circle configurations and assembly branch flips. Add continuity tests and tolerance sensitivity.
- Foot trajectories in body coordinates do not give yaw, speed, gait stability, or real ground contact. Grid is a reference plane. No mass/friction/inertia/motor torque model. No passive sleeve or PWM strategy proved steering.
- OBJ export from this handover is a frozen phase-0 mesh, no mates or parameterized B-rep; millimeters, Z-up. The older GLBs are not V04 geometry. Do not print any of them.
