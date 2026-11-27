"""Test the standalone lab in Chromium with WebGL and the software fallback."""

import io
import json
import os
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import shutil
import sys

from PIL import Image
from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cad/v05/src"))
from kinematics import solve

PAGE = ROOT / "lab/ALPHA2059_mechanical_lab_V05.html"


def slider(page, name, value):
    page.locator("#" + name).fill(str(value))
    page.locator("#" + name).dispatch_event("input")


def test(browser, expected):
    p = browser.new_page(viewport={"width": 1360, "height": 940})
    errors, external = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "request",
        lambda r: external.append(r.url)
        if r.url.startswith(("http:", "https:"))
        else None,
    )
    try:
        p.goto(PAGE.as_uri(), wait_until="load")
        mode = "file URI"
    except Error as e:
        if "ERR_BLOCKED_BY_ADMINISTRATOR" not in str(e):
            raise
        p.close()
        p = browser.new_page(viewport={"width": 1360, "height": 940})
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on(
            "request",
            lambda r: external.append(r.url)
            if r.url.startswith(("http:", "https:"))
            else None,
        )
        p.set_content(PAGE.read_text(), wait_until="load")
        mode = "inline standalone HTML (Chromium file navigation policy)"
    p.wait_for_function("window.lab && lab.frames()>0")
    panes = p.evaluate(
        "Object.fromEntries(Object.entries(lab.panes).map(([k,v])=>[k,v.gl?'webgl':v.ctx?'software':'none']))"
    )
    assert set(panes.values()) == {expected}, panes
    if expected == "webgl":
        renderer = p.evaluate(
            """() => {const gl=lab.panes.stock.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}"""
        )
    else:
        renderer = "2D canvas CPU rasterizer"
    # Mid-cycle CAD placements and browser poses are compared independently in body coordinates.
    probes = [
        (side, phase, shift)
        for side in (-1, 1)
        for phase in (0, 37, 90, 137, 183, 270, 359.5)
        for shift in (-0.4, 0, 0.4)
    ]
    actual = p.evaluate(
        """(probes) => probes.map(([s,t,h])=>{
        const v=lab.solve(s,t,h);return [...v.p,...v.q,v.theta,v.rear,v.rodA,v.gap,v.footF[0],v.footF[2]];})""",
        probes,
    )
    worst = 0
    for row, (side, phase, shift) in zip(actual, probes):
        pose = solve(phase, side, shift)
        vals = [
            *pose.p,
            *pose.q,
            pose.front,
            pose.rear,
            pose.rod,
            pose.guide_gap,
            *pose.front_foot,
        ]
        worst = max(worst, max(abs(a - b) for a, b in zip(row, vals)))
    assert worst < 1e-8
    p.locator("#step").click()
    assert p.evaluate("lab.state.phase") == 5
    p.locator("#back").click()
    assert p.evaluate("lab.state.phase") == 0
    p.locator("#reverse").click()
    p.locator("#play").click()
    p.wait_for_function("lab.state.phase>180")
    p.locator("#play").click()
    p.locator("#reset").click()
    for mode_id in ("cut", "drive", "joints", "stock"):
        p.locator('[data-mode="' + mode_id + '"]').click()
        assert p.evaluate("lab.state.mode") == mode_id
    for check in ("caps", "case", "labels", "ground"):
        p.locator("#" + check).uncheck()
        p.locator("#" + check).check()
    p.locator("#showHits").check()
    assert p.evaluate("lab.highlightType('neck','stock')") == -1
    p.locator("#showHits").uncheck()
    original = p.evaluate("lab.model('stock')[-1].footF")
    p.locator('[data-command="1"]').click()
    assert p.evaluate("lab.model('mod')[1].g[1] > lab.model('stock')[1].g[1]")
    assert p.evaluate("lab.model('mod')[-1].g[1] < lab.model('stock')[-1].g[1]")
    assert p.evaluate("lab.model('stock')[-1].footF") == original
    p.locator("#side").select_option("1")
    assert p.locator("#shiftVal").inner_text() == "0.40 mm"
    p.locator("#side").select_option("-1")
    slider(p, "amount", 1)
    slider(p, "phase", 90)
    assert (
        p.locator("#modGap").inner_text() == "-0.15 mm"
        and p.evaluate("lab.highlightType('fg-1','mod')") == -1
    )
    p.locator('[data-command="-1"]').click()
    assert p.locator("#modGap").inner_text() == "0.50 mm"
    p.locator("#variant").select_option("stock")
    assert p.evaluate("lab.model('mod')[-1].gap===lab.model('stock')[-1].gap")
    p.locator("#variant").select_option("guide")
    slider(p, "amount", 0.4)
    p.locator('[data-command="0"]').click()
    p.locator("#overlayFlag").uncheck()
    p.locator("#overlayFlag").check()
    p.locator("#inspectMode").select_option("solo")
    p.locator("#partSelect").select_option("rod-1")
    assert p.evaluate("lab.visible('rod-1','inspect')&&!lab.visible('motor','inspect')")
    p.locator("#hidePart").click()
    assert not p.evaluate("lab.visible('rod-1','inspect')")
    p.locator("#restoreParts").click()
    p.locator("#nextPart").click()
    p.locator("#prevPart").click()
    p.locator("#inspectMode").select_option("all")
    slider(p, "explode", 65)
    assert p.evaluate("lab.state.explode") == 65
    p.locator("#inspectPair").click()
    assert p.evaluate(
        "lab.state.inspectMode==='pair'&&lab.state.phase===lab.state.pair.worst_sample_deg"
    )
    assert p.locator("#explode").is_disabled()
    p.locator('[data-pane="mod"][data-camera="top"]').click()
    assert p.evaluate("lab.panes.mod.el===89&&lab.panes.stock.el===20")
    p.locator("#modCanvas").hover()
    p.mouse.wheel(0, -180)
    p.wait_for_function("lab.panes.mod.zoom>1 && lab.panes.stock.zoom===1")
    p.locator('[data-pane="mod"][data-camera="side"]').click()
    p.locator("#inspectMode").select_option("assembly")
    slider(p, "explode", 0)
    p.locator("#reset").click()
    pixels = {}
    for kind in ("stock", "mod", "inspect"):
        loc = p.locator("#" + kind + "Canvas")
        img = Image.open(io.BytesIO(loc.screenshot())).convert("RGB").resize((110, 75))
        pixels_rgb = (
            img.get_flattened_data()
            if hasattr(img, "get_flattened_data")
            else img.getdata()
        )
        pixels[kind] = sum(
            1
            for r, g, b in pixels_rgb
            if max(r, g, b) - min(r, g, b) > 30 or max(r, g, b) < 160
        )
        assert pixels[kind] > 85, (kind, pixels[kind])
    p.set_viewport_size({"width": 390, "height": 844})
    p.wait_for_function("document.documentElement.scrollWidth<=innerWidth")
    p.locator("#inspectPair").click()
    assert not errors and not external, (errors, external)
    result = dict(
        load=mode,
        panes=panes,
        renderer=renderer,
        nonbackground_pixels_in_sample=pixels,
        cross_language_cases=len(probes),
        max_numeric_difference=worst,
        mobile_width=390,
        page_errors=errors,
        external_requests=external,
    )
    if os.getenv("LAB_SCREENSHOTS"):
        p.set_viewport_size({"width": 1440, "height": 980})
        p.locator("#inspectMode").select_option("assembly")
        p.locator("body").evaluate("(b)=>window.scrollTo(0,0)")
        p.screenshot(
            path=str(
                Path(os.environ["LAB_SCREENSHOTS"]) / ("v05-" + expected + ".png")
            ),
            full_page=True,
        )
    p.close()
    return result


def local_navigation(browser):
    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(QuietHandler, directory=str(PAGE.parent))
    ) as httpd:
        thread = Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        page = browser.new_page()
        try:
            response = page.goto(f"http://127.0.0.1:{httpd.server_port}/{PAGE.name}")
            page.wait_for_function("window.lab && lab.frames()>0")
            assert response.status == 200
            page.locator("#step").click()
            assert page.evaluate("lab.state.phase") == 5
            return {"status": response.status, "phase_step_verified": True}
        finally:
            page.close()
            httpd.shutdown()
            thread.join()


if __name__ == "__main__":
    results = {}
    with sync_playwright() as pw:
        for name, args in [
            (
                "webgl",
                [
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                ],
            ),
            ("software", ["--disable-webgl"]),
        ]:
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"),
                args=["--no-sandbox", *args],
            )
            results[name] = test(browser, name)
            results[name]["local_http_navigation"] = local_navigation(browser)
            browser.close()
    (ROOT / "tests/v05/browser_results.json").write_text(
        json.dumps(results, indent=2) + "\n"
    )
    print(json.dumps(results, indent=2))
