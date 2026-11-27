"""Full-cycle constraint, guide clearance, steering sensitivity and rejection checks."""

from itertools import product
from math import asin, degrees, dist
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad/v05/src"))
from kinematics import CONFIG, G, continuous_guide_min, solve

PHASES = [n / 2 for n in range(721)]


def summarize(shift=0, side=-1, g=G):
    poses = [solve(t, side, shift, g) for t in PHASES]
    maxerr = max(max(p.rod_error, p.rocker_error) for p in poses)
    max_delta = max(dist(a.q, b.q) for a, b in zip(poses, poses[1:]))
    assert maxerr < 1e-8 and dist(poses[0].q, poses[-1].q) < 1e-8
    assert all(
        (p.p[0] - p.pivot[0]) * (p.q[1] - p.pivot[1])
        - (p.p[1] - p.pivot[1]) * (p.q[0] - p.pivot[0])
        < 0
        for p in poses
    )
    assert abs(continuous_guide_min(shift, g) - min(p.guide_gap for p in poses)) < 1e-8

    def excursion(which):
        xs = [getattr(p, which)[0] for p in poses]
        return max(xs) - min(xs)

    return dict(
        shift_mm=shift,
        side=side,
        front_x_span_mm=excursion("front_foot"),
        rear_x_span_mm=excursion("rear_foot"),
        max_closure_error_mm=maxerr,
        min_centered_guide_gap_mm=continuous_guide_min(shift, g),
        max_adjacent_q_step_mm=max_delta,
    )


def main():
    trial = CONFIG["guide_study"]["trial_offset"]
    cases = {
        f"{s}/{shift}": summarize(shift, s)
        for s, shift in product((-1, 1), (-trial, 0, trial))
    }
    assert max(v["max_adjacent_q_step_mm"] for v in cases.values()) < 0.1
    # Analyse 32 independent corners per side, including the matching C1 or C2 length.
    corners = []
    for s in (-1, 1):
        keys = [
            "crank",
            "guide_height",
            "slot_r",
            "guide_r",
            "rod_left" if s == 1 else "rod_right",
        ]
        for values in product(*(CONFIG["sensitivity"][k] for k in keys)):
            g = {**G, **dict(zip(keys, values))}
            for shift in (-trial, 0, trial):
                result = summarize(shift, s, g)
                corners.append((result, dict(zip(keys, values))))
    extrema = {}
    for shift in (-trial, 0, trial):
        subset = [c for c in corners if c[0]["shift_mm"] == shift]
        v, param = min(subset, key=lambda r: r[0]["min_centered_guide_gap_mm"])
        extrema[str(shift)] = dict(
            min_mm=v["min_centered_guide_gap_mm"],
            parameters=param,
            negative_count=sum(
                c[0]["min_centered_guide_gap_mm"] < -1e-9 for c in subset
            ),
            touch_count=sum(
                abs(c[0]["min_centered_guide_gap_mm"]) <= 1e-9 for c in subset
            ),
            total=len(subset),
        )
    rejects = []
    for key, change in [
        ("unreachable", {"rod_right": 120}),
        ("toggle", {"rear_height": 0.0, "rod_right": 64.8}),
        ("undefined front", {"crank": 7, "guide_height": 7}),
    ]:
        try:
            solve(90 if key == "undefined front" else 0, -1, g={**G, **change})
        except ValueError as e:
            rejects.append([key, str(e)])
        else:
            raise AssertionError(key)
    # At the nearest crank pose the guide still lies between the straight slot ends at flank contact.
    near = abs(G["guide_height"] - G["crank"])
    clearance = G["slot_r"] - G["guide_r"]
    assert G["slot_center"] - G["slot_half_straight"] < (near**2 - clearance**2) ** 0.5
    sweep = {
        "stock_and_guide": cases,
        "phases_per_case": len(PHASES),
        "sensitivity_case_count": len(corners),
        "sensitivity_pose_count": len(corners) * len(PHASES),
        "sensitivity_min_guide_clearance": extrema,
        "worst_one_sided_stock_flank_play_deg": degrees(asin(clearance / near)),
        "radial_eye_clearance_mm": G["eye_r"] - G["pin_r"],
        "leg_to_rod_axial_gap_mm": G["leg_y"]
        - G["leg_thickness"] / 2
        - G["rod_y"]
        - G["rod_thickness"] / 2,
        "disc_to_rod_axial_gap_mm": G["rod_y"]
        - G["rod_thickness"] / 2
        - G["disc_outer_y"],
        "toggle_and_reach_rejections": rejects,
        "variable_radius_study": {
            str(r): summarize(0, -1, {**G, "crank": r}) for r in (1.4, 1.8, 2.2)
        },
        "split_drive_example": {
            "outside_rpm": 15,
            "inside_rpm": 12,
            "relative_drift_deg_per_s": 18,
            "seconds_to_180_deg_drift": 10,
        },
        "scope": "Centred rigid branch, body-frame foot endpoints. No slip, force, yaw, motor power, certified print tolerance or physical validation inferred.",
    }
    print(json.dumps(sweep, indent=2))
    (ROOT / "tests/v05/kinematic_results.json").write_text(
        json.dumps(sweep, indent=2) + "\n"
    )


if __name__ == "__main__":
    main()
