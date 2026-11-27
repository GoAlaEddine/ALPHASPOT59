# ALPHA 2059 · V0.5 engineering findings

**Decision.** Keep the original drive for the first bench measurements. Test a pair of locked guide settings before committing to a servo. Keep split outputs as the alternative if the gearbox permits independent bearings and a second drive. A 0.40 mm adjustment each way changes the estimated front-foot paths, but some assumed dimension combinations make the guide bind. The next decision depends on the kit’s slot geometry and gearbox layout.

[Open the offline lab](../../lab/ALPHA2059_mechanical_lab_V05.html) · [Stock STEP assembly](../../cad/v05/reference/ALPHA2059_V05_ESTIMATED_STOCK.step) · [Measurement card](measurement_card.csv)

## What was reconstructed

The uploaded 32-file handover passed its ZIP CRC and 31-file SHA-256 manifest. The baseline commit is tagged `v0.4-handover`. The original Node test regenerated its 17,220 reference triangles and reproduced a maximum closure residual of 4.2633 × 10⁻¹⁴ mm across 2,884 evaluations. The V0.4 browser smoke test passed all three canvases through WebGL in this run. Chromium required inline loading.

The new CadQuery source builds 40 separate stock B-rep solids, plus a support plate and guide shoe for each side in the independent experiment. The stock STEP imported again as 40 valid solids. The offline viewer uses tessellations of those same sources. Display vertices are rounded to 0.01 mm. All interference volumes use the unrounded CAD. The right crank points toward the nose at 0°. X points toward the nose, Y left and Z up. Rotation is about Y for the output linkage.

A crank pin P drives the lower front eye and one rod end. The front leg swings until its slot centreline passes through the fixed guide G. The other rod end Q rocks about the rear upper pivot Bp. The solver intersects circles with radii equal to the separate rod length and rear rocker length and selects the lower branch. It rejects impossible circles and tangent toggles explicitly. Front slot height, rear rocker length, rear pivot elevation, axle spacing, rod lengths and left-side indexing have independent parameters. Each foot marker is a fixed point on its leg.

The assembly scan is available again. The sprue shows two slotted and two two-hole legs, handed C1/C2 rods with an eye and protruding pin, and C3 retainers. The illustration places the eyes at the gearbox and pins at the far ends. The exact mold, front/rear assignment, axis elevations, side indexing and fit of the owner’s specimen remain open. The original parts PDF is a redraw. The nominal 120 × 60 × 75 mm envelope remains a retailer-scale estimate. [Assembly sheet](https://abra-electronics.com/images/detailed/169/3_Untitled.png) · [ALPHA 2059 listing](https://tuni-smart-innovation.com/products/modele-de-jouet-alpha-2059-robot-pour-enfants)

### Evidence and assumptions register

| Feature | Evidence status and starting value | How to replace the assumption |
|---|---|---|
| Body envelope, cone drive, rod mechanism, AAA/solar modes | Retailer description and photographs. Nominal 120 × 60 × 75 mm. | Confirm variant and body dimensions M01–M03. Inspect each cover configuration. |
| Slotted and two-eye legs, handed C1/C2, retainers | Supported by the matching-looking assembly sheet. Its pixel scale and mold identity are unknown. | Photograph both hips and trace rod ends through one hand-driven cycle. |
| F and B spacing, H, R, C1 and C2, side indexing | Inferred from V0.4. Spacing 70 mm, guide and rocker 7 mm, crank 1.8 mm, rods 70 mm, relative phase 180°. | Record M04–M06, M14, M18, M19 and M24. Keep side-specific readings. |
| Bores, axial layers, guide free play, retention | Inferred pin and bore sizes and layer positions. CAD seats and reliefs are provisional. | M07–M13, M15–M17 and M20–M23. Inspect cap and pin tips with a scale. |
| External cases, supports, battery bay, gear cones | Simplified packaging envelopes. The reduction ratio and tooth shapes are unknown. | Obtain mounting cross-sections, gearbox dimensions and available space M25–M29. |
| Shoe shift, clearance variants and split-drive rates | Chosen experiment settings. The sensitivity intervals are deliberately imposed. | Substitute measured distributions and measured crank speed. Then run matched left/right bench trials. |
| Solver, solid checks and imported STEP | Numerically checked for this reconstruction. The kit has supplied zero measured dimensions. | Cross-check against scaled photos, hand rotation and loaded gait video. |

## Corrected interfaces and outstanding intersections

- The V0.4 circular lower boss reaches 3.40 mm above the drive eye. The intended slot starts 3.10 mm above it. In an exact circular reconstruction of that feature, the boss occupies 1.90647 mm³ of the nominal through-slot. Cutting the aperture after all leg unions leaves zero common volume. This number describes the circular B-rep reconstruction of the V0.4 features. Triangle facets in the old OBJ approximate those circles.
- The revised guide and pivot enter their supporting plates. The crank accepts a shallow modeled shaft socket. The rear crossmember ends on the inner faces of its plates. These inferred seats give explicit interfaces to measure. Crank retention, cap snaps and actual fastening details remain open.
- The nominal rod-to-leg face gap is 0.90 mm and the rod-to-disc face gap is 0.60 mm throughout a rigid cycle. The pin and eye radii leave 0.25 mm radial clearance. Loading, wear, rod bow, shaft end play and molded shoulders can change the clearances on a real kit.

The 3D check enumerated 780 unordered stock pairs at each of 360 poses, for 280,800 pair-poses. Disjoint bounding boxes rejected pairs before 7,965 OCCT Boolean intersections. Rotationally symmetric or stationary pairs with invariant relative geometry were cached. The reporting floor was 0.00001 mm³. Twelve pairs exceeded it at all 360 samples. The front and rear moving leg, rod and pin solids have no positive-volume overlap in those stock samples. Small sub-degree events and missing features can escape this check.

| Parts in the estimated assembly | Maximum sampled overlap (mm³ per pair) | Physical evidence needed |
|---|---:|---|
| Nose / mounting bridge | 688.279 | Inside nose cavity and mounting faces |
| Mounting bridge / gearbox and pan / gearbox | 117.000 and 75.337 | Cross-section through front drive |
| Mounting bridge / output bevel envelope | 6.022 | Rotating gear clearance and actual bridge shape |
| Upper shell / panel and upper shell / battery tray | 37.136 and 1.088 | Panel seat, shell and mode-specific battery cover |
| Tray / each AAA cell | 22.754 each | Tray floor, battery diameter and axial contacts |
| Upper battery support / each rear plate | 0.806 each | Rear mounting shoulders |
| Lower chassis / each front plate | 0.098 each | End cutouts and bosses |

Some are likely attachment seats or artifacts of showing solar and battery envelopes together. The bridge/gear overlap involves a rotating member and deserves inspection before using this layout. The lab’s pair selector shows both bodies assembled, the volume and the sampled phase. No artificial pocket was cut to disguise an unknown physical interface. [Full solid results](../../tests/v05/solid_results.json)

## Guide study and steering alternatives

The replacement plate has a vertical window. A shoe carries the original-size guide pin. A positive seat must transfer the side load to the plate. A mirrored selector would raise one shoe and lower the other. The lab represents the locked positions and the captured-pin geometry. Shoe capture along Y, detent mechanism, servo linkage, transition timing and available horn sweep require development. The 0.15 mm side gap in the study window is an exploration value. It is not a print allowance.

| Assumed guide shift on one side | Front foot X range in body frame | Rear foot X range | Minimum guide gap |
|---:|---:|---:|---:|
| −0.40 mm | 27.59 mm | 26.33 mm | 0.45 mm |
| 0 | 26.23 mm | 26.33 mm | 0.50 mm |
| +0.40 mm | 25.01 mm | 26.33 mm | 0.45 mm |

The gap formula uses the distance from the pin centre to the capsule’s central straight segment, then subtracts the pin radius from the available slot radius. Along a centred cycle, the guide-to-crank-pin distance ranges from the absolute difference to the sum of guide elevation and crank radius. These endpoints also give the continuous minimum guide gap in this model. In the ±1.00 mm stress position the guide penetrates the slot end by 0.15 mm. The exact solid check finds 1.17295 mm³ of overlap at the corresponding end pose. The maximum centred stock slack permits about ±5.52° of front-leg rotation at the closest approach. A real stance load can push the guide against either flank.

The sensitivity sweep used 64 deliberately constructed dimension corners per setting across both sides, with 721 crank phases per corner. For each signed 0.40 mm shift, 8 corners penetrated a slot end and 4 reached tangency. The worst signed margin was −0.20 mm. All 64 neutral corners cleared with a minimum of 0.20 mm. These are stress cases, not probabilities. The ranges and their evidence status are in the parameter file. [Parameters](../../cad/v05/estimated.json) · [Kinematic results](../../tests/v05/kinematic_results.json)

| Option | Commandable change | What the current evidence supports | Deciding bench test |
|---|---|---|---|
| Servo-selected eccentric or variable-stride joint | Park the crank and index opposed pin carriers to different radii. Positive shoulders carry drive load. Neutral sets equal radii. | With hypothetical radii 1.4 and 2.2 mm, front foot range is 20.43 and 31.99 mm. Rear range also changes, to 20.48 and 32.18 mm. A stationary selector still needs a rotating interface and positive locking. | Gauge radial room in both hubs. Compare positively locked fixed offsets on both sides, then prove the stopped selector disengages before rotation. |
| Split transmission | Two supported outputs drive the existing rods. Reduce the commanded side’s cadence for a turn. | Independent speed control is mechanically meaningful only if the common drive is truly separated. At an illustrative 15/12 rpm, relative crank phase drifts 18°/s and traverses 180° in 10 s. | Inspect axle separability, housing room and bearing support. Film drift, support contacts and current with independent drives. Establish a stable neutral phase if needed. |
| Servo-adjustable stationary guide | A guided shoe raises one guide and lowers its counterpart. Mechanical seats react cyclic load. | The 0.40 mm trial gives a 2.58 mm side-to-side difference in front foot X range, with the rear path unchanged. It retains the common shaft. | Measure the slot, then compare neutral and both mirrored locked settings on the same floor under load. |
| Phase-controlled common motor | An index sensor times different speed profiles around a single shared revolution. | Reparameterizing time leaves the rigid body-frame foot locus unchanged. Any directional response would come from contact timing, slip and compliance. | Alternate the profiles, randomize run order and compare video yaw against repeated stock drift at matched mean crank speed. |

For the first loaded test, mark the left and right cranks, photograph neutral, hand-turn a complete cycle with each positively retained trial setting, and stop if an end binds. Run ten neutral, ten left-setting and ten right-setting trials on the same marked floor with the same battery and payload. Alternate starting headings and record signed heading change over five seconds, forward distance, current peaks, jams, and return to neutral. Compare both turn signs with neutral scatter. The handover’s proposed 8/10 correct directions is a trial criterion. No physical runs have been made.

Measure peak shoe force over a whole cycle with a gauge before sizing a servo. For a linkage with shoe coordinates z₁ and z₂, a conservative torque estimate is (|F₁ dz₁/dθ| + |F₂ dz₂/dθ|) / efficiency, with distances in metres and θ in radians. Check the peak during release and indexing as well as while seated. Select the mechanical detent and only then a servo and supply using measured loads. A measured return to straight, repeatable left/right yaw, acceptable motor current and closed-shell fit are the steering decision gates.

## Electrical work and cost

The controller design uses a local password-protected ESP32 access point, a physical run interlock, fail-low driver enable and a 400 ms command watchdog. Native C++ tests passed boot, stop, stale sequence, stale session, unsupported demand, left/right calibration gating, lost connection, power-good and driver-fault inputs, and millisecond-counter rollover. The code is a host-tested control policy. Board flashing, radio latency, switch wiring, motor rails and actual stopping distance are still open. [Electrical integration and bench procedure](../../firmware/v05/INTEGRATION.md)

Tunisian product pages checked on 27 November 2026 showed 30.400 TND for the ESP32-C3 board and 37.000 TND for an available DRV8833 module. Their listed subtotal is 67.400 TND. The positional SG90 adds 6.935 TND at the listed backorder price. A 21.000 TND N20 is a candidate for a dimensional comparison only. The optional bare optical sensor is 0.850 TND. Power conversion, cutout, printed parts, metalwork, delivery and any motor matching are unpriced. The kit itself was listed at 49.000 TND and sold out. [BOM with dated supplier links and stock labels](bom_tn.csv)

## Physical inputs and release

Start with the four priority-1 entries on the measurement card. Send one orthogonal cap-off photo from each side with a scale in the joint plane, one photo showing the gearbox outputs, the crank throw and guide offsets, the front slot dimensions and guide diameter, and the rear pivot and two rod centre distances. Record the tool resolution and repeat each reading. For equivalent round ends, outside span minus the sum of their radii gives centre distance. A pin inside a bore is usually easier to locate with a close-fitting gauge pin. Keep unknown readings blank. The other card rows are for the next packaging and powered decisions.

The source scan has no usable scale for those measurements. The exact gears, masses, friction, contact sequence, material stiffness, stall/current limits and physical clearances remain unverified. A candidate passes to fabrication after matching measured geometry, a full tolerance and motion check, loaded steering and stop tests, and a process-specific coupon. At that point a separate shop package can contain only the selected new components, quantities, STEP and print meshes, material, orientation, tolerances and the French request. This revision’s STEP is for stock reference and inspection.

## Verification files

- [Stock closure, sensitivity and branch checks](../../tests/v05/kinematic_results.json)
- [Solid interference and positive collision controls](../../tests/v05/solid_results.json)
- [STEP readback and carrier interface checks](../../tests/v05/cad_results.json)
- [V0.4 browser rerun](../../tests/v05/v04_browser_rerun.json) and [V0.5 browser results](../../tests/v05/browser_results.json). Chromium rendered all three V0.5 canvases in SwiftShader WebGL and in the explicit 2D fallback. Controls, independent cameras, component and collision isolation, plotting, the 390 px layout and 42 cross-language pose comparisons passed per renderer. File-URL navigation was blocked by browser policy, so each used the standalone HTML inline. Normal navigation over loopback HTTP also loaded the standalone file and passed phase stepping. Hardware GPU, endurance and physical operation remain untested.
- [Rebuild and test commands](../../V05.md).
