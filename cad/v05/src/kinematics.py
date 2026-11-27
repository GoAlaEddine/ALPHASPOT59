"""Planar stock linkage in millimetres. Positive rotation about +Y tips +Z toward +X."""

from dataclasses import dataclass
from math import atan2, cos, degrees, dist, hypot, radians, sin, sqrt
from pathlib import Path
import json

BASE = Path(__file__).resolve().parents[1]
CONFIG = json.loads((BASE / "estimated.json").read_text())
G = CONFIG["geometry"]


@dataclass(frozen=True)
class Pose:
    angle: float
    p: tuple
    q: tuple
    guide: tuple
    pivot: tuple
    front: float
    rear: float
    rod: float
    slot_distance: float
    guide_gap: float
    rod_error: float
    rocker_error: float
    front_foot: tuple
    rear_foot: tuple


def foot_point(g, joint, angle):
    dx, dz = g["foot_x"], g["foot_z"]
    return (
        joint[0] + dx * cos(angle) + dz * sin(angle),
        joint[1] - dx * sin(angle) + dz * cos(angle),
    )


def solve(phase, side, shift=0.0, g=G):
    """Centreline slot solution, lower circle-intersection branch. shift translates G in Z."""
    if side not in (-1, 1):
        raise ValueError("side must be -1 or +1")
    length = g["rod_left"] if side == 1 else g["rod_right"]
    rocker = g["rocker"]
    if min(length, rocker, g["crank"], g["guide_r"], g["slot_r"]) <= 0:
        raise ValueError("non-positive linkage dimension")
    angle = radians(phase + (g["left_phase_deg"] if side == 1 else 0))
    p = g["front_x"] + g["crank"] * cos(angle), g["axis_z"] + g["crank"] * sin(angle)
    pivot = g["rear_x"], g["axis_z"] + g["rear_height"]
    guide = g["front_x"], g["axis_z"] + g["guide_height"] + shift
    dx, dz = p[0] - pivot[0], p[1] - pivot[1]
    span = hypot(dx, dz)
    if not abs(length - rocker) < span < length + rocker:
        raise ValueError("rear linkage unreachable or at toggle")
    u, v = dx / span, dz / span
    along = (rocker**2 - length**2 + span**2) / (2 * span)
    height = sqrt((rocker - along) * (rocker + along))
    q = pivot[0] + along * u + height * v, pivot[1] + along * v - height * u
    gx, gz = guide[0] - p[0], guide[1] - p[1]
    guide_distance = hypot(gx, gz)
    if guide_distance <= 1e-10:
        raise ValueError("front leg orientation undefined")
    front = atan2(gx, gz)
    rear = atan2(pivot[0] - q[0], pivot[1] - q[1])
    rod = -atan2(p[1] - q[1], p[0] - q[0])
    gap = (
        g["slot_r"]
        - g["guide_r"]
        - max(0, abs(guide_distance - g["slot_center"]) - g["slot_half_straight"])
    )
    return Pose(
        angle,
        p,
        q,
        guide,
        pivot,
        front,
        rear,
        rod,
        guide_distance,
        gap,
        abs(dist(p, q) - length),
        abs(dist(q, pivot) - rocker),
        foot_point(g, p, front),
        foot_point(g, q, rear),
    )


def continuous_guide_min(shift=0.0, g=G):
    """Minimum circular-pin to capsule-boundary clearance on the centred full cycle."""
    separation = abs(g["guide_height"] + shift)
    distances = (abs(separation - g["crank"]), separation + g["crank"])
    end_excursion = max(abs(value - g["slot_center"]) for value in distances)
    return g["slot_r"] - g["guide_r"] - max(0, end_excursion - g["slot_half_straight"])


def movement(group, side, pose, g=G):
    """Neutral drawing origins and Y rotations, shared by the CAD assembly and its checks."""
    f, b, z = g["front_x"], g["rear_x"], g["axis_z"]
    if group in ("fl", "fc"):
        return (f, z), pose.p, degrees(pose.front)
    if group in ("rl", "rc", "rod", "rpin"):
        a = pose.rear if group in ("rl", "rc") else pose.rod
        return (b, z), pose.q, degrees(a)
    if group in ("fp", "crank"):
        return (f, z), (f, z), -degrees(pose.angle)
    if group in ("fg", "shoe"):
        return (f, z + g["guide_height"]), pose.guide, 0.0
    return (0, 0), (0, 0), 0.0
