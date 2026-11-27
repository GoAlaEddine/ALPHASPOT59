"""Build one offline HTML from the research solids and the original V04 canvas renderer."""

import base64
import json
from pathlib import Path
import sys
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad/v05/src"))
from kinematics import CONFIG
from stock import build

BASE = Path(__file__).resolve().parent
OUTPUT = BASE.parent / "ALPHA2059_mechanical_lab_V05.html"


def renderer():
    v04 = (
        (BASE.parent / "ALPHA2059_mechanical_lab_V04.html")
        .read_text()
        .split("<script>")[1]
    )
    setup = v04[v04.index("function init(view)") : v04.index("const identity=")]
    drawing = v04[v04.index("function software(") : v04.index("function plot()")]

    def change(source, old, new):
        if source.count(old) != 1:
            raise ValueError("Unrecognised V04 renderer splice: " + old)
        return source.replace(old, new)

    setup = change(
        setup,
        "vec3 base=mix(color,vec3(.11,.69,.75),highlight*.55);",
        "vec3 base=mix(color,highlight<0.?vec3(.94,.22,.12):vec3(.05,.63,.55),abs(highlight)*.70);",
    )
    drawing = change(
        drawing,
        "highlight=kind==='inspect'&&id===state.selection&&state.inspectMode!=='solo'",
        "highlight=highlightType(id,kind)",
    )
    drawing = change(
        drawing,
        "highlight?v*.45+[.11,.69,.75][j]*.55:v",
        "highlight?v*.3+(highlight<0?[.94,.22,.12]:[.05,.63,.55])[j]*.7:v",
    )
    drawing = change(
        drawing,
        "gl.uniform1f(u.highlight,kind==='inspect'&&id===state.selection&&state.inspectMode!=='solo'?1:0)",
        "gl.uniform1f(u.highlight,highlightType(id,kind))",
    )
    drawing = change(
        drawing,
        "scale*=v.zoom;",
        """if(kind==='inspect' && state.inspectMode==='pair'){
        const points = state.pair.ids.flatMap(id => {
            const b=meta[id].bounds, transform=xf(id,M,kind), corners=[];
            for(const x of [b[0],b[3]])for(const y of [b[1],b[4]])for(const z of [b[2],b[5]])
                corners.push(apply([x,y,z],transform));
            return corners;
        });
        const lo=[0,1,2].map(j=>Math.min(...points.map(p=>p[j])));
        const hi=[0,1,2].map(j=>Math.max(...points.map(p=>p[j])));
        target=mul(add(lo,hi),.5);scale=Math.min(W,Ht)/(1.2*Math.max(...sub(hi,lo),10));
    }
    scale*=v.zoom;drawGhost(v,kind,target,r,up,scale,W,Ht);""",
    )
    drawing = change(
        drawing,
        "['fg'+state.side,'fp'+state.side,'shim'+state.side]",
        "['fg'+state.side,'fp'+state.side]",
    )
    drawing = change(
        drawing, "if(p&&p.d<35)select(p.id)", "if(p&&p.d<35){select(p.id);sync()}"
    )
    return setup + drawing


def encoded(arr):
    return base64.b64encode(arr.tobytes()).decode("ascii")


def meshes():
    data = {}
    for part in build().values():
        bounds = part.shape.BoundingBox()
        v, t = part.shape.tessellate(0.06, 0.22)
        # Quantisation is confined to display. Exact solids and audit use OCCT geometry.
        coords = np.rint(np.array([p.toTuple() for p in v]) * 100)
        if np.abs(coords).max() > 32767 or len(v) >= 65536:
            raise ValueError(part.id + " exceeds compact display-mesh encoding")
        data[part.id] = {
            "v": encoded(coords.astype("<i2")),
            "i": encoded(np.asarray(t, dtype="<u2")),
            "side": part.side,
            "group": part.group,
            "color": part.color,
            "kind": part.kind,
            "name": part.name,
            "note": part.note,
            "ex": part.ex,
            "center": list(bounds.center.toTuple()),
            "bounds": [
                bounds.xmin,
                bounds.ymin,
                bounds.zmin,
                bounds.xmax,
                bounds.ymax,
                bounds.zmax,
            ],
        }
    return data


def main():
    audit = json.loads((ROOT / "tests/v05/solid_results.json").read_text())
    for rec in audit["overlapping_pairs"].values():
        if "sample_phases_deg" not in rec:
            if (
                rec["overlap_samples"]
                != rec["last_sample_deg"] - rec["first_sample_deg"] + 1
            ):
                raise ValueError(
                    "Regenerate the audit to load individual collision phases."
                )
            rec["sample_phases_deg"] = list(
                range(rec["first_sample_deg"], rec["last_sample_deg"] + 1)
            )
    runtime = (BASE / "runtime.js").read_text().replace("/*__RENDERER__*/", renderer())
    page = (BASE / "page.html").read_text().replace("/*__RUNTIME__*/", runtime)
    for marker, var, content in [
        ("CONFIG", "config", CONFIG),
        ("MESHES", "data", meshes()),
        ("AUDIT", "audit", audit),
    ]:
        payload = json.dumps(content, separators=(",", ":")).replace("</", "<\\/")
        page = page.replace(
            "/*__" + marker + "__*/", "const " + var + "=" + payload + ";"
        )
    OUTPUT.write_text(page)
    print(OUTPUT, OUTPUT.stat().st_size)


if __name__ == "__main__":
    main()
