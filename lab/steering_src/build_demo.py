"""Build the standalone steering demo from the V0.5 CAD and playback code."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
V05 = HERE.parent / "v05_src"
sys.path.insert(0, str(V05))
from build_lab import CONFIG, meshes, renderer


def slice_between(source, first, after):
    start = source.index(first)
    return source[start:source.index(after, start)]


def shared_motion():
    source = (V05 / "runtime.js").read_text()
    setup = source[:source.index("const state = {")]
    solve = slice_between(source, "function solve(", "function excursion(")
    transform = slice_between(source, "function xf(", "function apply(")
    # Apply both steering guides in every camera. The demo uses assembled poses.
    transform = transform.replace("function xf(id, poses, kind)", "function xf(id, poses)")
    transform = transform.replace('((k === "fg" || k === "shoe") && kind === "mod")',
                                  '(k === "fg" || k === "shoe")')
    transform = transform.replace(
        '  if (kind === "inspect" && ["assembly", "all"].includes(state.inspectMode))\n'
        '    offset = add(offset, mul(part.ex, state.explode / 100));\n', "")
    if "kind" in transform:
        raise ValueError("Update the demo to match the V0.5 pose interface.")
    return setup + solve + transform


def shared_renderer():
    source = renderer()
    setup = source[:source.index("for(let p of Object.values(panes))")]
    software = slice_between(source, "function software(", "function draw(kind)")
    software = software.replace("highlight=highlightType(id,kind)", "highlight=0")
    software = software.replace("pix[i]=241;pix[i+1]=245;pix[i+2]=247",
                                "pix[i]=238;pix[i+1]=241;pix[i+2]=234")
    software = software.replace("kind==='stock'?850:540", "kind==='robot'?850:540")
    return setup + software


def main():
    data = meshes()
    for side, color in [(1, "#18a58a"), (-1, "#db7547")]:
        for name in ("fg", "shoe"):
            data[name + str(side)]["color"] = color
    # The demo needs geometry, transforms, and materials from each mesh.
    data = {name: {key: part[key] for key in ("v", "i", "side", "group", "kind", "color")}
            for name, part in data.items()}
    payloads = "\n".join(
        f"const {name}={json.dumps(value, separators=(',', ':'))};"
        for name, value in (("config", CONFIG), ("data", data))
    )
    page = (HERE / "page.html").read_text()
    for key, value in (
        ("DATA", payloads),
        ("SHARED", shared_motion()),
        ("RENDERER", shared_renderer()),
        ("DEMO", (HERE / "demo.js").read_text()),
    ):
        page = page.replace("/*__" + key + "__*/", value)
    output = HERE.parent / "ALPHA2059_steering_demo.html"
    output.write_text(page)
    print(output, output.stat().st_size)


if __name__ == "__main__":
    main()
