"""Run from any directory. Broad-phase AABBs, then OCCT B-rep common volumes at assembled poses."""

from itertools import combinations
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad/v05/src"))
from stock import build, disc, placed, slot
from kinematics import G

OUT = ROOT / "tests/v05/solid_results.json"
VOL_EPS = 1e-5  # mm³, reporting floor for the Boolean operation
PHASES = list(range(360))


def common_volume(a, b):
    # Face contact is intentional at several interfaces, and has zero volume.
    return sum(x.Volume() for x in a.intersect(b).Solids())


def bbox_overlap(a, b):
    return all(
        min(getattr(a, k + "max"), getattr(b, k + "max"))
        - max(getattr(a, k + "min"), getattr(b, k + "min"))
        > 1e-7
        for k in "xyz"
    )


def main():
    parts = build()
    stock = [p for p in parts.values() if p.kind != "study"]
    overlaps, cache = {}, {}
    bool_tests = comparisons = 0
    for phase in PHASES:
        poses = {p.id: placed(p, phase) for p in stock}
        boxes = {key: shape.BoundingBox() for key, shape in poses.items()}
        for a, b in combinations(stock, 2):
            comparisons += 1
            if not bbox_overlap(boxes[a.id], boxes[b.id]):
                continue
            key = (a.id, b.id)
            # These groups have identical shape in world space at every stock phase.
            fixed = {"fixed", "frontplate", "rearplate", "rp", "fg", "input", "output"}
            if key in cache:
                volume = cache[key]
            else:
                volume = common_volume(poses[a.id], poses[b.id])
                bool_tests += 1
                if a.group in fixed and b.group in fixed:
                    # Input and output here contain only axially symmetric complete solids.
                    cache[key] = volume
            if volume <= VOL_EPS:
                continue
            table = overlaps.setdefault(
                " / ".join(key), {"sample_phases_deg": [], "max_mm3": 0}
            )
            table["sample_phases_deg"].append(phase)
            if round(volume, 6) > table["max_mm3"]:
                table.update(max_mm3=round(volume, 6), worst_sample_deg=phase)
    f, y, z = G["front_x"], -G["leg_y"], G["axis_z"]
    aperture = slot(
        f,
        y,
        z + G["slot_center"],
        G["slot_r"],
        G["slot_half_straight"],
        G["leg_thickness"] + 0.2,
    )
    boss = disc(f, y, z, 3.4, G["leg_thickness"]).cut(
        disc(f, y, z, G["eye_r"], G["leg_thickness"] + 1)
    )
    old = common_volume(boss, aperture)
    new = common_volume(parts["fl-1"].shape, aperture)
    assert old > 0.1 and new < VOL_EPS
    # Exact minimum end-clearance witnesses and positive collision control on one side.
    guides = []
    for shift in (-1, -0.4, 0, 0.4, 1):
        for phase in (90, 270):
            leg = placed(parts["fl-1"], phase, shift)
            pin = placed(parts["fg-1"], phase, shift)
            guides.append(
                dict(
                    shift_mm=shift,
                    phase_deg=phase,
                    occ_distance_mm=round(leg.distance(pin), 9),
                    intersection_mm3=round(common_volume(leg, pin), 8),
                )
            )
    assert any(w["intersection_mm3"] > 0.01 for w in guides)
    assert all(
        w["intersection_mm3"] < VOL_EPS for w in guides if abs(w["shift_mm"]) <= 0.4
    )
    report = {
        "units": "mm, mm³",
        "stock_solids": len(stock),
        "study_solids": len(parts) - len(stock),
        "phases_deg": PHASES,
        "compared_pairs_per_phase": len(stock) * (len(stock) - 1) // 2,
        "pair_poses": comparisons,
        "boolean_common_calls_after_culling_and_cache": bool_tests,
        "volume_reporting_floor_mm3": VOL_EPS,
        "overlapping_pairs": overlaps,
        "legacy_lower_boss_in_ideal_slot_mm3": round(old, 8),
        "v05_leg_in_ideal_slot_mm3": round(new, 8),
        "guide_witnesses": guides,
        "scope": "Full revolution at 1° steps of the nominal stock B-reps. Sub-degree events may be missed. No whitelist removes positive volume. AABB is only a rejection test. Contact, snap fits, tolerance extremes, wire and ground loads require separate checks. Guide witnesses additionally test displaced guide and front leg.",
    }
    for values in overlaps.values():
        phases = values["sample_phases_deg"]
        values["overlap_samples"] = len(phases)
        values["first_sample_deg"] = phases[0]
        values["last_sample_deg"] = phases[-1]
        if len(phases) == phases[-1] - phases[0] + 1:
            del values["sample_phases_deg"]
    OUT.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
