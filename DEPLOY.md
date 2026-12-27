# CounterTalk — deploy to Render (free, no card)

Status Dec 27, 2026: the repo is ready and pushed to
https://github.com/Youngie108/countertalk-iris5 (public, no secrets in it).
The live Render service is NOT created yet — that step needs a browser
(Render account sign-up) and a fresh Sign-Speak key, both described below.

## Why Render

- Free web service, **no credit card required** (verified against Render's
  own 2026 docs and pricing page, Dec 27, 2026): 512 MB RAM, 0.1 CPU,
  750 instance hours/month, Docker deploys from GitHub, env vars in the
  dashboard, managed HTTPS at `https://countertalk-iris5.onrender.com`.
- Koyeb is OUT: new accounts need a card with a $29 hold and start on the
  $29/month Pro plan. Fly.io is OUT: its dashboard demands a card for the
  Free plan (parked Dec 26). Railway's trial is $5 of credit that runs out
  and Vercel serverless cannot run the long polling calls (translate takes
  ~30s, generate longer) or the Python/ffmpeg helper.
- Free-tier limits to know: the service **spins down after 15 minutes of
  no traffic** and takes ~1 minute to wake on the next request. Judges
  hitting a cold link see Render's loading page for about a minute, then
  the app. Optional: a free UptimeRobot monitor pinging `/health` every
  14 minutes keeps it warm through Jan 5.

## What the deployed app needs

Exactly one secret: `SIGN_SPEAK_API_KEY` — a v1 Sign-Speak key (starts
`s8k_`). The app reads it from the environment; it is never in the repo.

**The stored "CounterTalk-phone" key cannot be reused here.** Its value
lives only in Muse's secure vault and cannot be read back. Create a fresh
key in the portal (client.sign-speak.com/portal/keys, "Create API key",
Secret type, any name e.g. "CounterTalk-render") and paste it into Render
in the same session, before closing the creation dialog — Sign-Speak shows
the full value only once. The old keys can stay; an unused key costs
nothing. Do NOT paste the key in chat.

## Deploy steps (about 10 minutes, in a browser)

1. Go to https://dashboard.render.com/register and sign up with GitHub
   (account Youngie108). No card is asked for.
2. New -> Web Service -> Build and deploy from a Git repository ->
   select `Youngie108/countertalk-iris5`, branch `main`.
3. Settings: Name `countertalk-iris5`, Region Frankfurt (closest to Lagos
   judges are anywhere; either region works), Runtime **Docker**
   (auto-detected from the Dockerfile), Instance Type **Free**.
   Health Check Path: `/health`.
4. Environment Variables -> Add: key `SIGN_SPEAK_API_KEY`, value = the
   fresh portal key from above. (NODE_ENV=production is already in
   render.yaml.)
5. Create Web Service. First Docker build takes ~5–10 minutes.
6. Open https://countertalk-iris5.onrender.com — homepage loads.
   Verify: `/api/status` returns `{"configured":true,...}` (may take a
   minute on first wake).

## Verify live (after deploy)

From any terminal or browser:
- `GET /health` -> `{"ok":true,"app":"countertalk"}`
- `GET /api/status` -> `configured: true`
- `GET /api/models` -> model list incl. `iris.5.glance`
- `POST /api/sign-translate` with `{"videoUrl":
  "https://www.sign-speak.com/landing/signcaption-demo.mp4"}` -> the
  known text ("Guess what? This is a real demonstration..."), confidence
  ~0.92. (The server crops the signer inset first; the raw clip alone
  translates empty.)
- `POST /api/sign-generate` with `{"text":"Hello, how can I help you?"}`
  -> `videoUrl` serving a playable MP4.
- `POST /api/speech` with `{"text":"Hello, welcome to the pharmacy
  counter."}` -> MP3 audio.

## If Render ever blocks the account

Fallback in order: (1) Railway trial via GitHub verification ($5 credit,
no card at signup — but it expires, so only as a stopgap); (2) a static
frontend on Render/Vercel plus this VM as the API proxy is NOT durable —
the VM is not publicly reachable. The repo is host-portable: any Docker
host that sets `PORT` and `SIGN_SPEAK_API_KEY` runs it unchanged.
