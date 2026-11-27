"""Export the estimated named stock assembly as STEP. Study pieces stay outside all stock exports."""

import argparse
from pathlib import Path
import cadquery as cq
from kinematics import BASE
from stock import build, placed


def export(parts, path, phase=0.0, part_id=None):
    if part_id is not None:
        part = parts[part_id]
        if part.kind == "study":
            raise ValueError("Guide studies have no manufacturing release.")
        cq.exporters.export(placed(part, phase), str(path))
        return
    assembly = cq.Assembly(name="ALPHA2059_V05_ESTIMATED_STOCK_mm")
    for part in parts.values():
        if part.kind == "study":
            continue
        color = cq.Color(*(int(part.color[i : i + 2], 16) / 255 for i in (1, 3, 5)))
        assembly.add(placed(part, phase), name=part.id, color=color)
    assembly.export(str(path))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "--phase", type=float, default=0.0, help="right crank phase, degrees"
    )
    cli.add_argument("--part", help="export one assembled stock part by its lab ID")
    cli.add_argument(
        "--out",
        type=Path,
        default=BASE / "reference/ALPHA2059_V05_ESTIMATED_STOCK.step",
    )
    a = cli.parse_args()
    if a.part and a.out == BASE / "reference/ALPHA2059_V05_ESTIMATED_STOCK.step":
        cli.error("Supply --out for an individual part")
    a.out.parent.mkdir(parents=True, exist_ok=True)
    export(build(), a.out, a.phase, a.part)
