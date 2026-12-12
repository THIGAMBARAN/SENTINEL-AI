# Render deployment — Sentinel AI 3.1
The app requires a Node web service, not a static site. Git-backed deploys require the extracted source repository on GitHub.
- Plan: Free (subject to account eligibility and runtime memory limits).
- Runtime: Node; Node 24 recommended. Build: `npm install`. Start: `npm start`.
- Health check path: `/api/health` (public readiness-only endpoint). Application API remains token-protected.
- Environment variables: `HOST=0.0.0.0`; `NODE_VERSION=24` (or available Node 24 release); `SENTINEL_TOKEN` (generate a random access secret, never commit it). Render provides PORT automatically.
- SQLite is stored locally. On free ephemeral filesystems, incident history may be lost on restart or redeploy. Export postmortems before reset. No paid persistent disk is assumed.
- Optional external LLM/GitHub configuration remains disabled unless explicitly set. Local trained kNN works without provider credentials.
- Cold starts may take time; controlled test clusters start several Node processes. Free-plan memory/cpu capacity must be confirmed by deployment logs and a full incident test. 
- After deployment, verify the health URL and dashboard, enter the demo access token in Settings, inject a controlled fault, investigate, verify, approve, and obtain HTTP 200 recovery.
