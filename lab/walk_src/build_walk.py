"""Package the contact simulation, linkage solver and CAD meshes as offline HTML."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "steering_src"))
from build_demo import CONFIG, meshes, shared_motion, shared_renderer


def build():
    parts = meshes()
    for side, color in [(1, "#18a58a"), (-1, "#db7547")]:
        for name in ("fg", "shoe"):
            parts[name + str(side)]["color"] = color
    keys = ("v", "i", "side", "group", "kind", "color")
    data = {name: {key: part[key] for key in keys} for name, part in parts.items()}
    declarations = "\n".join(
        f"const {name}={json.dumps(value, separators=(',', ':'))};"
        for name, value in (("config", CONFIG), ("data", data))
    )
    motion = shared_motion().replace("function xf(id, poses)", "function localPartTransform(id, poses)")
    page = (HERE / "page.html").read_text()
    for key, body in (
        ("DATA", declarations),
        ("MOTION", motion),
        ("RENDERER", shared_renderer()),
        ("PHYSICS", (HERE / "physics.js").read_text()),
        ("SIMULATOR", (HERE / "simulator.js").read_text()),
    ):
        page = page.replace("/*__" + key + "__*/", body)
    output = HERE.parent / "ALPHA2059_walking_simulator.html"
    output.write_text(page)
    print(output, output.stat().st_size)


if __name__ == "__main__":
    build()
