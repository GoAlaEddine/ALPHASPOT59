# Tests and reproducibility

- `node tests/check_and_export.mjs` — no external dependencies, checks actual V04 analytic solver and regenerates reference geometry. 2,884 evaluations passed; report in analytic_results.json. No full collision or dynamics validation.
- `python tests/browser_smoke.py` — requires Python Playwright and Chromium (or CHROMIUM_PATH). Re-run at handover: file URI blocked by sandbox Chromium administrator policy, so the unchanged HTML was loaded inline into a fresh page. All three CPU fallback canvases initialized, 5-degree step, view switching, isolation, explode and modification selection passed, no page errors. Hardware WebGL and direct local-file navigation were not reverified in this run. No pixel-level visual regression or animation endurance test.
