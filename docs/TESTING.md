# Verification and limits

Run npm test using Node 22.13+ (24 recommended). See TEST_RESULTS.txt for the latest recorded output. Tests include four full HTTP incident lifecycles, separate process PIDs, SQLite-backed query evidence, source validation, challenge guard, rejection of invalid approval, candidate hash, real failed-canary rollback, restart persistence, local kNN held-out replay and fresh fault inference, ingestion validation, external adapter contract stubs, and dashboard DOM rendering contract.

Run node benchmark.mjs docs/BENCHMARK_RESULTS.json to reproduce four before/after HTTP suites. Each uses separate service processes. Expected rejection counts as a pass only for the appropriate inventory rejection. Raw response latencies are measured and machine-dependent.

Run npm run train to regenerate the local classifier and model evidence. 16 training and 12 held-out observations are independently collected from a controlled HTTP lab; identical fault classes and some policy values recur; not a production evaluation. Weighted nearest-neighbor agreement is not a confidence probability.

Run npm run telemetry-demo while the app is running. TELEMETRY_DEMO_RESULTS.txt records a real independent local app's 200/503/200 and receiver confirmation.

The optional Playwright script test/ui-check.cjs requires an actual installed Chromium and works with an unauthenticated local app. The build environment has a launcher but no Chromium executable, so the visual/browser test remains unverified. DOM-stub tests validate rendering logic, not screenshots or responsive visual appearance. Provider contract tests use explicit stubs. A live GitHub connectivity attempt timed out in the earlier build; no live provider keys/model were supplied. No Docker build, public deployment or finished video is claimed.
