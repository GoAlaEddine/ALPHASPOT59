# ALPHA 2059 — Mechanical reverse-engineering handover

**Baseline: revision 04 / rigid linkage solver. Handover: 2026-11-27.**

Project objective: convert the inexpensive ALPHA 2059 solar/battery mechanical dog into an attractive, compact ESP32-connected robot that can be remotely driven forward, stopped, and commanded to turn left/right (reverse if mechanically reliable). Preserve as much of its original shell, legs, and transmission as possible. The owner now accepts a small servo or a second motor and outsourced 3D printing in Tunisia if they enable a genuinely practical solution. No bulky exposed steering contraptions; no lifting platform. The owner does not own a 3D printer.

## Start here in Codex

1. Extract this archive into a repository. Commit the untouched baseline before changes. `AGENTS.md` defines project-specific rules.
2. Read `CODEX_START.md`, `engineering/01_stock_and_evidence.md`, `engineering/02_design_options.md`, `engineering/03_electronics_and_firmware.md`, and `engineering/04_validation_and_fabrication.md`.
3. Open `lab/ALPHA2059_mechanical_lab_V04.html` directly in a browser. No server, CDN or build process is needed. It is the exact original V04 source, not a screenshot or rewritten version.
4. Run `node tests/check_and_export.mjs` (Node 18+). This reads the real baseline solver, checks 2,884 cases and regenerates the reference OBJ and JSON. The results are included.
5. Collect measurements using `engineering/measurements.csv`. Do not turn visual approximations into production dimensions. Use a separate revision for any new CAD or HTML.

## Package map

| Path | Purpose |
|---|---|
| `lab/` | Latest three-pane interactive HTML, complete inline source |
| `cad_reference/` | V04 phase-zero OBJ/MTL and part/parameter JSON, extracted directly from V04; reference only |
| `engineering/` | Design history, requirements, alternatives, electronics, validation, measurements, BOM and French quote request |
| `references/` | Links/evidence notes, prior parts guide, V04 screenshots and user's fabrication-page screenshot |
| `tests/` | Reproducible analytic check and CAD reference export, results and browser smoke-test record |
| `archive/` | Older V01/V02/V03 HTML and original concept GLBs; superseded, not production CAD |

## Status and limits

This is a **complete handover of available work**, not a completed steering design. The physical kit has not been measured in this conversation. There is no verified factory CAD, exact gear ratio, calibrated dynamics, working steering prototype or print-ready part. The manual scan is available online but could not be downloaded into this archive; see `references/SOURCES.md`. The screenshot of the fabricator does not establish its URL, price, material capability or identity. The included OBJ is raw triangle reference geometry, not watertight mechanical solids. No component has been ordered or submitted to the shop. No previous experimental approach is assumed to work. Prices are historical leads, not guaranteed current quotes.

The baseline solver passes its own closure tests but not a full interference analysis. Correct any geometric errors before redesigning the transmission. See `engineering/01_stock_and_evidence.md` for concrete limitations and likely collision investigation areas.
