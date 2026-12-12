# SENTINEL AI — Autonomous Reliability Intelligence

## Elevator pitch
SENTINEL AI turns measured service failures into ML-assisted source repairs, independent regression tests, human-approved recovery and auditable postmortems.

## Inspiration
Outages require more than an AI suggestion. A proposed repair must account for measured traces, source code, verification and operator control. We built a compact lab that demonstrates the complete loop.

## What it does
Four separate HTTP service processes generate measured traces, real SQL-backed capacity evidence and reproducible failures. A local weighted kNN model diagnoses the fault from trace and policy features. A bounded source template produces a code diff, and an independent cluster tests six cases. The challenge guard deliberately proposes a plausible broken comparison that is blocked. An approved candidate must match its tested hash and recover successfully in a real canary; otherwise previous source is restored. Incidents persist in SQLite, and independent external applications can send read-only telemetry.

## How we built it
Node.js, HTTP, child processes, IPC, SQLite, worker threads, native JavaScript, CSS and SVG. Six HTTP regression cases include acceptance and rejection boundaries. The bundled local classifier was trained on 16 measured examples and evaluated on 12 held-out controlled observations. Optional OpenAI/Ollama support receives source and trace evidence, with local fallback. GitHub REST provides read-only repository context.

## Challenges
Safe source generation, concurrent process startup, measurement accuracy and distinguishing lab evidence from production claims. We implemented bounded source templates, separate test processes, exact source hashing, real canary recovery and tested rollback.

## Accomplishments
Four reproducible fault types and 24/24 winning-candidate regression checks in the controlled benchmark. The local classifier correctly predicted all 12 held-out controlled observations; this is not a production accuracy claim. Three independent external HTTP requests (200, 503, 200) were measured and received by the server. The incorrect boundary fix was blocked, and a failed canary restored the previous source.

## What we learned
Machine learning can assist diagnosis without being trusted to execute arbitrary code. Real measurements, independently executed tests, negative cases, approval and auditable rollbacks matter.

## What's next
Multi-host services, OTLP/OpenTelemetry integrations, representative incident datasets, actual repository-aware PR suggestions, hardened sandboxing and enterprise authorization.

## Built with
Node.js, JavaScript, SQLite, HTTP, IPC, Child Processes, Worker Threads, k-Nearest Neighbors, HTML, CSS, SVG, OpenAI API, Ollama, GitHub REST API, SHA-256, Docker (optional).

## Honest scope
Synthetic controlled workload and small evaluation; actual HTTP and SQL are measured. No production payments or database pools. Source repairs are template-limited. Live external providers, deployment and completed video must not be claimed until verified. AI assistance was used; disclose pre-event planning as required. Add your actual repository and recorded 2–5 minute video.
