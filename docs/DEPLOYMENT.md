# Deployment & submission

## Push to GitHub

Create an empty repository named SENTINEL-AI in your GitHub account. From the extracted folder:

```bash
git init
git add .
git commit -m "Build SENTINEL AI reliability lab"
git branch -M main
git remote add origin https://github.com/THIGAMBARAN/SENTINEL-AI.git
git push -u origin main
```

If your username or repository differs, use your actual repository URL. Authenticate through GitHub's normal login flow. Verify that .env was excluded; never commit API keys. These commands are instructions, not evidence that a repository was created.

## Deploy as a Node web service

Use a host that supports persistent Node HTTP processes, e.g. Render or Railway; static-only services will not run this backend. Follow the provider's current setup, availability and pricing.

- Connect the GitHub repo.
- Node version: 24 (22.13+ minimum; built-in SQLite required).
- Build: npm install (no runtime dependencies).
- Start: npm start.
- Set HOST=0.0.0.0 and a high-entropy SENTINEL_TOKEN (generate one with a password manager).
- Set OPENAI_API_KEY, OPENAI_MODEL and GITHUB_TOKEN only if needed.
- Let the host provide PORT.
- Use its HTTPS endpoint. On the dashboard click the Settings gear and enter the SENTINEL_TOKEN.
- Verify the full lifecycle with your deployment. Share access securely with authorized judges; do not publish the access token in a public project description.

A Dockerfile is included for container hosting. Example:

```bash
docker build -t sentinel-ai .
docker run --rm -p 127.0.0.1:3000:3000 -e SENTINEL_TOKEN=your-local-dev-token sentinel-ai
```

Open http://127.0.0.1:3000 and enter the local development token. Replace the example token, upload no credentials.

## Devpost checklist

- Submit before Dec 12, 2026, 5 PM EST (Dec 13, 3:30 AM IST); confirm schedule updates on official Devpost.
- Add your actual GitHub repository and completed project description.
- Record a real 2–5 minute demo (use docs/DEMO_SCRIPT.md).
- Add a live link only if you actually deploy and test it.
- Disclose pre-event work and AI assistance where appropriate.
- Do not claim live external AI/GitHub calls if you have not executed them successfully.

## V3 persistent disk

Mount a persistent writable directory and set SENTINEL_DATA_DIR to that path to retain incident evidence across host restarts (if the provider supports persistent storage). The container defaults to /app/data, owned by the non-root node user. Without a persistent volume, host redeploys may erase state. A local Ollama model is optional for local use; cloud hosting does not automatically include an Ollama server. The OpenAI adapter is the simpler optional cloud route.
