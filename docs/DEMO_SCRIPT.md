# Three-minute judge demo

Start on a clean V3 dashboard, and open a second terminal for optional external telemetry. Record actual screen and voice.

| Time | Narration / action |
|---|---|
| 0:00–0:20 | “SENTINEL AI turns measured failures into tested, human-approved repairs. Four separate service processes, actual HTTP traces, SQLite evidence, and a local trained model.” Show proof strip. |
| 0:20–0:45 | Inject Inventory comparison bug. Show HTTP 503 and the inventory span including PID and SQL evidence. “A source predicate rejects a valid order.” |
| 0:45–1:10 | Investigate. Show local kNN predicted class, neighbor agreement, and source diff. “Our local model learns from measured fault observations. The candidate comes from a guarded template, not arbitrary executable output.” |
| 1:10–1:45 | Challenge guard: try the strict greater-than patch; run tests and show exact-capacity failure. Switch to rules candidate and test; all six pass. “The naive patch fails a boundary test even though normal orders succeed.” |
| 1:45–2:10 | Show tested hash, check approval, apply. Show real HTTP 200. “The exact tested candidate is required; a failed recovery probe restores prior source.” |
| 2:10–2:40 | Show trace history, new successful probe, recovery duration and downloadable Markdown report. If time, run npm run telemetry-demo and inspect the independent app's 200/503/200. |
| 2:40–3:00 | “Our lab benchmark passed 24/24 candidate regression cases, and the small held-out model evaluation classified 12/12. Next: production telemetry and arbitrary repository integration, behind stronger safety boundaries.” |

Record 2–5 minutes; upload the real video. Never call the sample model a general-purpose LLM or claim live OpenAI/GitHub unless you actually verify the provider. Don't reveal credentials or private repository contents.
