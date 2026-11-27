"""Check STEP round-trip, axial constraint datums, and clearance of the guide-carrier study."""

import json
from math import dist
from pathlib import Path
import sys
import cadquery as cq

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad/v05/src"))
from kinematics import CONFIG, solve
from stock import build, placed

parts = build()
path = ROOT / "cad/v05/reference/ALPHA2059_V05_ESTIMATED_STOCK.step"
assembly = cq.importers.importStep(str(path)).val()
stock = [p for p in parts.values() if p.kind != "study"]
assert len(assembly.Solids()) == len(stock) == 40 and assembly.isValid()
# STEP volumes must survive interchange within 1 ppm.
source_volume = sum(p.shape.Volume() for p in stock)
delta = abs(sum(s.Volume() for s in assembly.Solids()) - source_volume)
assert delta / source_volume < 1e-6
worst = 0
for s in (-1, 1):
    for t in (0, 29, 90, 139, 180, 229, 270, 329):
        pose = solve(t, s)
        for id, expected in [
            ("fp", pose.p),
            ("rpin", pose.q),
            ("fg", pose.guide),
            ("rp", pose.pivot),
        ]:
            shape = placed(parts[id + str(s)], t)
            center = shape.Center()
            worst = max(worst, dist([center.x, center.z], expected))
assert worst < 1e-8
study = []
for s in (-1, 1):
    for shift in (
        -CONFIG["guide_study"]["trial_offset"],
        0,
        CONFIG["guide_study"]["trial_offset"],
    ):
        carrier = placed(parts["carrier" + str(s)], 0, shift)
        shoe = placed(parts["shoe" + str(s)], 0, shift)
        pin = placed(parts["fg" + str(s)], 0, shift)
        shoe_to_frame = shoe.distance(carrier)
        pin_overlap = sum(i.Volume() for i in pin.intersect(shoe).Solids())
        assert (
            abs(shoe_to_frame - CONFIG["guide_study"]["edge_clearance"]) < 1e-7
            and pin_overlap < 1e-6
        )
        study.append(
            dict(
                side=s,
                shift_mm=shift,
                shoe_to_frame_mm=round(shoe_to_frame, 8),
                pin_to_shoe_overlap_mm3=pin_overlap,
            )
        )
result = dict(
    step_reimport_solids=len(assembly.Solids()),
    valid=assembly.isValid(),
    relative_volume_difference=delta / source_volume,
    max_placed_pin_axis_error_mm=worst,
    carrier_checks=study,
)
(ROOT / "tests/v05/cad_results.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps(result, indent=2))
