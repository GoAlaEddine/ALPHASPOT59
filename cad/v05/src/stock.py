"""Editable stock reconstruction and a separate guide-carrier experiment, CadQuery 2.7."""

from dataclasses import dataclass
from math import hypot
import json
import cadquery as cq

from kinematics import BASE, CONFIG, G, movement, solve

META = json.loads(
    (BASE.parents[1] / "cad_reference/v04_parameters_and_parts.json").read_text()
)["parts"]
COLORS = {
    "body": "#333c40",
    "leg": "#efb62a",
    "case": "#485359",
    "cap": "#2e3538",
    "rod": "#ece3c5",
    "pin": "#8c9ba6",
    "drive": "#9eacb0",
    "power": "#314653",
    "study": "#14878a",
}
IVORY, YELLOW = "#e6daba", "#f2b830"
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def box(x, y, z, length, width, height):
    return cq.Solid.makeBox(
        length, width, height, (x - length / 2, y - width / 2, z - height / 2)
    )


def cylinder(origin, axis, radius, length):
    return cq.Solid.makeCylinder(radius, length, origin, axis)


def disc(x, y, z, radius, thickness):
    return cylinder((x, y - thickness / 2, z), Y, radius, thickness)


def between(x, side, z, radius, a, b):
    return disc(x, side * (a + b) / 2, z, radius, b - a)


def prism(points, y, thickness):
    return (
        cq.Workplane("XZ", origin=(0, y + thickness / 2, 0))
        .polyline(points)
        .close()
        .extrude(thickness)
        .val()
    )


def slot(x, y, z, radius, half_length, thickness):
    return (
        cq.Workplane("XZ", origin=(x, y + thickness / 2, z))
        .slot2D(2 * (radius + half_length), 2 * radius, 90)
        .extrude(thickness)
        .val()
    )


def beam(a, b, y, width, thickness):
    dx, dz = b[0] - a[0], b[1] - a[1]
    length = hypot(dx, dz)
    nx, nz = -dz * width / (2 * length), dx * width / (2 * length)
    return prism(
        [
            (a[0] + nx, a[1] + nz),
            (b[0] + nx, b[1] + nz),
            (b[0] - nx, b[1] - nz),
            (a[0] - nx, a[1] - nz),
        ],
        y,
        thickness,
    )


def leg(x, y, z, front, g=G):
    t = g["leg_thickness"]
    h = g["slot_center"] if front else g["rocker"]
    ring = disc(x, y, z + 3.5, 10.1, t).cut(disc(x, y, z + 3.5, 8.8, t + 1))
    lower = disc(x, y, z, 3.4, t)
    if front:
        upper = slot(x, y, z + h, 2.8, g["slot_half_straight"], t)
        upper_bore = slot(x, y, z + h, g["slot_r"], g["slot_half_straight"], t + 2)
    else:
        upper = disc(x, y, z + h, 3.1, t)
        upper_bore = disc(x, y, z + h, g["pivot_eye_r"], t + 2)
    ribs = []
    for sign in (-1, 1):
        ribs.extend(
            [
                beam((x + sign * 3, z), (x + sign * 9.4, z + 2.1), y, 1.5, t - 1.2),
                beam(
                    (x + sign * 2.55, z + h),
                    (x + sign * 9.15, z + 5.8),
                    y,
                    1.25,
                    t - 1.2,
                ),
            ]
        )
    # Widths and centres follow V04 legMesh. A shallow inboard relief represents the molded shin.
    path = [
        (0, -4.8, 7.2),
        (-2.3, -10, 6.5),
        (-5.2, -18, 5.2),
        (-7, -24, 3.7),
        (-5.3, -28, 3.5),
        (0, -33, 3.2),
        (6, -38.5, 2.7),
        (g["foot_x"], g["foot_z"] + 2.2, 2.5),
    ]

    def outline(nodes, shrink):
        a, b = [], []
        for i, (dx, dz, w) in enumerate(nodes):
            u, v = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            length = hypot(v[0] - u[0], v[1] - u[1])
            nx, nz = -(v[1] - u[1]) / length, (v[0] - u[0]) / length
            a.append((x + dx + w * shrink * nx, z + dz + w * shrink * nz))
            b.append((x + dx - w * shrink * nx, z + dz - w * shrink * nz))
        return a + list(reversed(b))

    shin = prism(outline(path, 1), y, t)
    relief = prism(outline(path, 0.65), y - (1 if y > 0 else -1) * t * 0.36, t * 0.6)
    foot = box(x + g["foot_x"], y, z + g["foot_z"] + 1.2, 6.8, 6, 2.4)
    # Cutting datums after every union keeps every bore clear through the full width.
    return (
        ring.fuse(lower, upper, *ribs, shin.cut(relief), foot)
        .cut(disc(x, y, z, g["eye_r"], t + 2), upper_bore)
        .clean()
    )


def plate(x, y, z, front, carrier, g=G):
    t = g["plate_thickness"]
    h = g["guide_height"] if front else g["rear_height"]
    if not front:
        return disc(x, y, z + h, 6.5, t).cut(disc(x, y, z + h, g["pivot_r"], t + 2))
    top = disc(x, y, z + h, 5.6 if carrier else 4.5, t)
    raw = (
        disc(x, y, z, 6.4, t)
        .fuse(
            top, *(beam((x + s * 5, z), (x + s * 4, z + h), y, 3, t) for s in (-1, 1))
        )
        .clean()
    )
    if carrier:
        c = CONFIG["guide_study"]
        opening = box(
            x,
            y,
            z + h,
            c["shoe_width"] + 2 * c["edge_clearance"],
            t + 2,
            c["shoe_height"] + 2 * c["end_travel"],
        )
    else:
        opening = disc(x, y, z + h, g["guide_r"], t + 2)
    return raw.cut(disc(x, y, z, g["bearing_r"], t + 2), opening).clean()


def connecting_rod(x, y, z, length, g=G):
    f, t = x + length, g["rod_thickness"]
    a = (x + 2.35, z)
    b = (x + 8, z + 0.7)
    c = (f - 8, z + 0.7)
    d = (f - 2.55, z)
    # Small overlapping joints avoid gaps at the bends of the molded web.
    return (
        disc(x, y, z, 2.8, t)
        .fuse(
            disc(f, y, z, 3, t),
            beam(a, b, y, 2.4, t),
            beam(b, c, y, 2.4, t),
            beam(c, d, y, 2.4, t),
            disc(b[0], y, b[1], 1.2, t),
            disc(c[0], y, c[1], 1.2, t),
        )
        .cut(disc(x, y, z, g["pin_r"], t + 2), disc(f, y, z, g["eye_r"], t + 2))
        .clean()
    )


def half_shell(x, z, length, inner, outer, above):
    origin = x - length / 2, 0, z
    tube = cylinder(origin, X, outer, length).cut(cylinder(origin, X, inner, length))
    return tube.intersect(
        box(
            x,
            0,
            z + (outer / 2 if above else -outer / 2),
            length + 2,
            2 * outer + 2,
            outer,
        )
    )


def rounded_box(x, y, z, l, w, h, r):
    return (
        cq.Workplane("XY").box(l, w, h).edges("|X").fillet(r).val().translate((x, y, z))
    )


@dataclass
class Part:
    id: str
    shape: cq.Shape
    group: str
    side: int
    color: str
    kind: str
    name: str
    note: str
    ex: list


def build(g=G):
    parts = {}

    def add(id, shape, group="fixed", side=0, color=None, note=None, name=None):
        m = META.get(id, {})
        kind = m.get("kind", "study")
        solids = shape.Solids()
        if len(solids) != 1 or not shape.isValid() or shape.Volume() <= 0:
            raise ValueError(f"{id}: {len(solids)} solids, valid={shape.isValid()}")
        parts[id] = Part(
            id,
            solids[0],
            group,
            side,
            color or COLORS[kind],
            kind,
            name or m.get("name", id),
            note or m.get("desc", ""),
            m.get("ex", [0, side * 12, 0]),
        )

    f, b, z, h = g["front_x"], g["rear_x"], g["axis_z"], g["guide_height"]
    ry = g["rod_y"]
    # Fixed components are packaging envelopes. Joined features are single B-reps.
    add(
        "pan",
        half_shell(-1, 49, 58, 15.8, 17.1, False)
        .fuse(*(box(-1, s * 15.7, 48, 58, 1.2, 8) for s in (-1, 1)))
        .clean(),
    )
    add(
        "top",
        box(-1, 0, 56, 62, 29, 1.6)
        .fuse(*(box(-1, s * 14.1, 58.45, 62, 1.1, 4) for s in (-1, 1)))
        .clean(),
    )
    add("shell", half_shell(-1, 53, 60, 17.4, 18.7, True), color=YELLOW)
    add(
        "solar",
        rounded_box(-1, 0, 72.7, 51, 29, 2.4, 0.9),
        color="#243a50",
        note="Panel and frame envelope. Wiring, connectors and optical detail are omitted.",
    )
    tray = (
        box(-3, 0, 58, 49, 24, 1.1)
        .fuse(
            *(box(-3, s * 11.55, 61.8, 49, 1.1, 7.7) for s in (-1, 1)),
            *(box(x, 0, 61.8, 1.1, 24, 7.7) for x in (-26.95, 20.95)),
        )
        .clean()
    )
    add("battery", tray)
    for s in (-1, 1):
        add(
            "cell" + str(s),
            cylinder((-25, s * 5.8, 63.3), X, 5, 43.5)
            .fuse(cylinder((18.4, s * 5.8, 63.3), X, 2, 1.6))
            .clean(),
            color="#8296a3",
        )
    add(
        "head",
        rounded_box(51, 0, 51, 16, 38, 25, 5),
        color=YELLOW,
        note="Solid keep-out for the outer nose. Internal attachment and cavities await inspection.",
    )
    add("neck", rounded_box(42, 0, 51, 13, 18, 7, 1))
    add(
        "rearBridge",
        rounded_box(
            b,
            0,
            z + g["rear_height"],
            11,
            2 * g["plate_y"] - g["plate_thickness"],
            5,
            1,
        ),
        note="Crossmember ends at the two inner support faces. The mounting method awaits measurement.",
    )
    # A narrow inboard side wall connects the gearbox floors, outside the motor shaft line.
    case = (
        box(f - 6, 0, z - 7.8, 25, 24, 1.3)
        .fuse(
            box(f - 6, 0, z + 8, 25, 24, 1.3), box(f - 12, 11.35, z + 0.1, 5, 1.3, 15.8)
        )
        .clean()
    )
    add(
        "gearcase",
        case,
        color=IVORY,
        note="Open case envelope with an inferred joining rib. Gear train and housing walls require measurement.",
    )
    add("motor", rounded_box(f - 27, 0, z, 18, 13, 13, 2), color="#9aa6ab")
    add("motorShaft", cylinder((f - 18, 0, z), X, 1.15, 15), "input")
    add(
        "bevelIn",
        cq.Solid.makeCone(6.4, 2.5, 3.9, (f - 6.7, 0, z), X).cut(
            cylinder((f - 7, 0, z), X, 1.15, 5)
        ),
        "input",
        color="#ba9555",
    )
    add(
        "bevelOut",
        cq.Solid.makeCone(2.5, 6.4, 3.9, (f, 2.8, z), Y).cut(
            disc(f, 4.75, z, g["axle_r"], 5)
        ),
        "output",
        color=IVORY,
    )
    add(
        "axle",
        disc(f, 0, z, g["axle_r"], 2 * (g["disc_inner_y"] + 0.7)),
        "output",
        note="Common shaft hypothesis. Shallow crank sockets represent an assumed engagement.",
    )
    for s in (-1, 1):
        y = s * g["leg_y"]
        sy = s * g["plate_y"]

        def put(id, shape, color=None, note=None, name=None):
            add(id + str(s), shape, id, s, color, note, name)

        put("frontplate", plate(f, sy, z, True, False, g))
        put("rearplate", plate(b, sy, z, False, False, g))
        put(
            "crank",
            between(f, s, z, g["disc_r"], g["disc_inner_y"], g["disc_outer_y"]).cut(
                between(
                    f,
                    s,
                    z,
                    g["axle_r"],
                    g["disc_inner_y"] - 0.1,
                    g["disc_inner_y"] + 0.7,
                )
            ),
            IVORY,
        )
        put(
            "fp",
            between(
                f + g["crank"], s, z, g["pin_r"], g["disc_outer_y"], g["pin_end_y"]
            ),
        )
        for id, x, height, r in [
            ("fg", f, h, g["guide_r"]),
            ("rp", b, g["rear_height"], g["pivot_r"]),
        ]:
            put(
                id,
                between(
                    x,
                    s,
                    z + height,
                    r,
                    g["plate_y"] - g["plate_thickness"] / 2,
                    g["pin_end_y"],
                ),
            )
        length = g["rod_right"] if s == -1 else g["rod_left"]
        put("rod", connecting_rod(b, s * ry, z, length, g), IVORY)
        put(
            "rpin",
            between(b, s, z, g["pin_r"], ry - g["rod_thickness"] / 2, g["pin_end_y"]),
        )
        for front, x in ((True, f), (False, b)):
            put("fl" if front else "rl", leg(x, y, z, front, g))
            rim = between(x, s, z + 3.5, 9.8, 27.2, 29.1).cut(
                between(x, s, z + 3.5, 9.0, 27.1, 28.4)
            )
            put("fc" if front else "rc", rim)
        c = CONFIG["guide_study"]
        put(
            "carrier",
            plate(f, sy, z, True, True, g),
            "#39717a",
            "Replacement plate with a vertical window. Guide study dimensions are estimates.",
            "Guide support plate " + ("L" if s == 1 else "R"),
        )
        shoe = box(
            f, sy, z + h, c["shoe_width"], g["plate_thickness"], c["shoe_height"]
        ).cut(disc(f, sy, z + h, g["guide_r"], g["plate_thickness"] + 2))
        put(
            "shoe",
            shoe,
            "#19aa9a",
            "Shoe supports the guide in the study. Retention, indexing and actuator attachment require design.",
            "Sliding guide shoe " + ("L" if s == 1 else "R"),
        )
    return parts


def placed(part, phase=0, shift=0, g=G):
    shape = part.shape
    if part.group in ("input", "output"):
        axis = X if part.group == "input" else Y
        p = (g["front_x"], 0, g["axis_z"])
        return shape.rotate(p, tuple(a + b for a, b in zip(p, axis)), -phase)
    if not part.side:
        return shape
    pose = solve(phase, part.side, shift, g)
    (ox, oz), (px, pz), angle = movement(part.group, part.side, pose, g)
    if angle:
        shape = shape.rotate((ox, 0, oz), (ox, 1, oz), angle)
    return shape.translate((px - ox, 0, pz - oz))
