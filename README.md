# SENTINEL AI V3 — Autonomous Reliability Intelligence

**Detect. Diagnose. Challenge. Verify. Recover.**

SourceHacks V1 competition prototype. SENTINEL AI turns controlled real HTTP failures into a locally trained machine-learning diagnosis, constrained source repair, independent regression checks, human-approved recovery, and exportable evidence.

## Run on Windows, macOS or Linux

Install Node.js **22.13+ (Node 24 recommended)**. Open a terminal in the extracted SENTINEL_AI_V3 directory.

```bash
npm start
```

Open http://127.0.0.1:3000. No dependencies, database setup, or API key required.

**Best three-minute judge demonstration:**

1. Choose **Inject fault → Inventory comparison bug**.
2. Inspect HTTP 503, inventory failure, separate service PIDs and SQL-backed trace evidence.
3. Click **Investigate root cause**. The default weighted 5-nearest-neighbor classifier predicts the root cause from measured traces and source features. It does not consume the incident label during classification.
4. Review the source diff changing `capacity <= requested` to `capacity >= requested`.
5. Click **Challenge guard**, run six tests; the deliberately incomplete > patch fails exact capacity and cannot be approved. Restore the rules candidate, then run six tests again.
6. Check approval and apply. The exact tested hash is checked, a real HTTP canary verifies recovery, and the source and incident are persisted. A failed canary restores the previous policy.
7. Export JSON or Markdown postmortem.

## Architecture

Four separate child processes: checkout gateway, DB capacity service, delayed payment service and inventory service. DB and inventory services perform actual SQLite queries on controlled data. Calls use loopback HTTP; response/span timings and IDs are measured. No real payment transaction or production database is involved. Node's built-in SQLite stores incident snapshots with WAL; generated source is exported to data/live-policy.mjs. The SQLite snapshot is authoritative.

## Local machine learning (no API key)

The bundled weighted kNN classifier uses 16 training observations and five nearest examples. The recorded evaluation classified 12/12 held-out controlled observations correctly. These are small lab observations, not independent production incidents; neighbor agreement is not a calibrated probability. The model predicts the fault class, while an allowlisted repair template supplies the proposed change. If the model disagrees with detection or lacks agreement, labeled deterministic rules are used.

Regenerate measured training data and evaluation:

```bash
npm run train
```

Optional real LLM:
- Copy .env.example to .env, set OPENAI_API_KEY and optionally OPENAI_MODEL; then run `node --env-file=.env server.mjs`.
- Or configure a locally installed Ollama model with OLLAMA_MODEL, leave OPENAI_API_KEY blank, and use the same Node command. Ollama must already be running on loopback port 11434.
- External API failure falls back to the local investigation, clearly labeled. No arbitrary model output executes.

## Monitor a separate application

Keep Sentinel running. Open a second terminal in the same directory:

```bash
npm run telemetry-demo
```

The included sender starts a separate HTTP app, genuinely measures three requests and sends bounded telemetry envelopes to /api/ingest. The dashboard shows them in External application telemetry. When token protection is enabled, set SENTINEL_TOKEN in the sender environment. Set SENTINEL_URL if using a different port. This custom telemetry contract is not the full OpenTelemetry protocol. External signals are read-only and cannot trigger repairs.

## Validation

```bash
npm test
node benchmark.mjs docs/BENCHMARK_RESULTS.json
```

Recorded evidence:
- docs/TEST_RESULTS.txt — actual automated tests
- docs/BENCHMARK_RESULTS.json — before/after real HTTP regression cases across four scenarios
- docs/MODEL_EVALUATION.json — training/held-out data and predictions
- docs/TELEMETRY_DEMO_RESULTS.txt — actual external HTTP sender/receiver evidence

## GitHub and deployment

Read-only GitHub metadata, commits and optional small text-file preview. Set a least-privilege GITHUB_TOKEN if needed. No repository changes or remote source execution. See docs/DEPLOYMENT.md for Git commands and hosting instructions. Use Node 24 and a persistent writable disk. Dockerfile is included; container build and public deployment have not been performed.

## Safety and limitations

- Controlled lab with separate processes, not production-distributed multi-host infrastructure.
- Database and stock checks use real SQL but synthetic data and do not modify stock or manage real connection pools.
- Source generation allows only bounded integers and comparison operators in a trusted template; no unrestricted code edits.
- Test worker uses independent child processes, deadlines and memory limits. This is not a hostile-code sandbox.
- Human approval and hash match are mandatory; canary failure restores previous source. Local single-user auth is not enterprise security.
- Default loopback binding; non-loopback requires SENTINEL_TOKEN and HTTPS. External service secrets stay server-side.
- Live OpenAI/Ollama/GitHub providers and browser visuals are unverified in the build environment. The local model, HTTP services, SQLite, rollback, external telemetry and API workflow have executable tests and evidence.

## Premium UI 3.1
Redesigned the visual command center, shield illustration, navigation, telemetry cards, service topology, incident response ordering, responsive layouts, accessible status indicators and report presentation. The backend and all V3 functionality remain intact. For Render, see docs/RENDER_DEPLOY.md.
