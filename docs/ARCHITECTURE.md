# V3 architecture

```mermaid
flowchart LR
 UI[Command center] --> API[Sentinel control plane]
 EXT[Instrumented app] -->|Read-only ingest| API
 API --> GW[Gateway process]
 GW --> DB[Database process / SQLite]
 GW --> PAY[Payment process]
 GW --> INV[Inventory process / SQLite]
 GW --> TR[Measured trace spans]
 TR --> ML[Weighted 5-nearest-neighbor classifier]
 ML --> GEN[Bounded source template]
 API -->|Optional| LLM[OpenAI or local Ollama]
 LLM --> GEN
 GEN --> DIFF[Source diff + SHA-256]
 DIFF --> WORK[Worker with four independent service processes]
 WORK -->|Six tests pass| APPROVE[Human approval + matching hash]
 APPROVE --> CANARY[Live HTTP canary]
 CANARY -->|Pass| STORE[SQLite incident snapshot and audit]
 CANARY -->|Fail| ROLLBACK[Restore prior source]
 API --> GH[Read-only GitHub]
```

## Service data plane

Service-process.mjs is started four times using fork and IPC. Each child listens on its own dynamically allocated loopback port and has a distinct OS PID. Only the dashboard/API is exposed. The control plane distributes validated configuration through IPC and awaits acknowledgment before probing. Gateway uses fetch with bounded timeouts and records monotonic request/span durations, HTTP status, IDs and SQL evidence. The database/inventory services execute prepared SQLite SELECT queries against in-memory tables of controlled limits; the payment service uses a deliberate delay, not a payment processor. Gateway and checkout share one process.

## Model and investigation

Training script generates actual HTTP traces for four fault classes from distinct controlled observations. Features include failing service/status, source policy values and measured duration. Weighted k=5 nearest-neighbor inference uses the feature vector only. Output label is checked against detection before a bounded patch is proposed. 16 training observations, 12 separately collected holdout observations. The dataset is tiny and controlled; accuracy is not generalizable. Model evidence and raw measurements are bundled. Optional external LLM provides structured JSON, never arbitrary code.

## Repair lifecycle and trust

The trusted generator creates a JS module containing three numeric constants and a real inventory predicate. Only bounded values and allowlisted operators are accepted. Test worker starts a separate cluster of four processes with faulty and candidate source. Six cases include a negative excess-demand case and exact-capacity boundary. A challenge option deliberately proposes a strict > repair that is blocked. The candidate SHA-256 must agree with both source diff and passed test results. The approve operation applies validated config, probes live over HTTP, records success or restores prior config and resynchronizes services on failure.

## Persistence and reporting

SQLite WAL stores the current state snapshot, rolling 90 internal traces, 100 external event envelopes, audit history and last 20 archived incidents. Generated source is exported atomically via temp+rename. The database snapshot is authoritative across restarts; it is a single-user lab database, not a multi-tenant audit ledger. JSON export includes raw traces and tests; Markdown postmortem is human-readable.

## External telemetry

POST /api/ingest accepts service, status, durationMs, traceId, with strict type/length/range validation, server receive timestamp and optional bearer auth (mandatory on non-loopback bind). Data does not enter the repair pipeline. The included sender instruments an independent HTTP server and sends actual measured status/duration. This is a custom API, not OTLP.

## Security boundary

No source fetched from GitHub is executed or passed to the LLM. AI only proposes bounded values. Fixed provider destinations; no arbitrary server-side URLs. Worker with timeout/memory cap executes trusted source templates only. Child processes terminate on IPC disconnect. Public deployments require HTTPS, a generated high-entropy token and least-privilege API keys. Production use requires stronger auth, durable transactional event storage, actual service integrations and hostile-code isolation.
