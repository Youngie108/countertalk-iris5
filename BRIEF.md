# IRIS 5 Hackathon (Sign-Speak) — Entry Brief

Prepared Dec 20, 2026 (prep only — nothing registered or submitted yet).
Official: https://www.sign-speak.com/hackathon · Rules: https://www.sign-speak.com/hackathon/rules · Docs: https://docs.sign-speak.com/

## The contest

- **Prizes:** $7,500 cash — 1st $5,000, 2nd $1,500, 3rd $1,000. One prize per entry/person.
- **Deadline:** Dec 31, 2026, 11:59 PM ET = **Jan 1, 2027, 05:59 WAT**. Registration closes at the same moment.
- **Judging:** Jan 1–5, 2027. Winners announced on or about Jan 6, 2027 at CES (no attendance needed, no travel covered).
- **Eligibility:** 18+, solo or team (only the representative registers). Excluded residents: Brazil, Crimea, Cuba, Iran, North Korea, Russia. **Nigeria is eligible.** One entry per person/team; entry is FINAL once submitted — no edits (sponsor may allow fixing a broken link only).
- **You keep ownership** of what you build. Sponsor gets a 3-year promo license on project name/idea/description/screenshots (not source code, not faces).
- **Winner admin:** potential winners emailed ~Jan 5; affidavit/forms must be returned **within 1 business day** or the prize is forfeited. Paid by wire within 60 days of completed forms; W-8BEN for non-US winners. Watch Gmail closely Jan 5–6.

## How to get the API key + $100 credit (exact steps, not done yet)

1. Register on https://www.sign-speak.com/hackathon with **name, email, country of residence** and accept the Official Rules. (Registration form is on the hackathon page.)
2. Go to the API portal **https://client.sign-speak.com** and sign in **with the same email** used to register; activate API access and accept the Sign-Speak API terms.
3. The **$100 credit is added automatically the first time you sign in to the portal** with the registered email. One per person, expires 12 months after being added, unused credit stays on the account, cannot be cashed out. **Nothing is charged when credits run out** — continued use needs a paid plan you choose.
4. Create/copy the API key in the portal. Note: the new **/v1 API** (docs.sign-speak.com) uses different keys from the legacy API — make sure the key is a v1 key. Keep it server-side only, never in frontend code or chat/files.

## Submission requirements (form on the hackathon page)

- Name, email, optional team name + collaborators
- Project name, short description (1–2 sentences)
- What problem it solves and who it is for (≤1000 chars)
- Which parts are new (≤1000 chars) — judges score only new parts
- **Working prototype:** live link / test build / install steps, free for judges, **available through Jan 5, 2027**, must use the Sign-Speak API
- **Demo video:** ≤3 minutes, public or unlisted on YouTube or Vimeo, English or ASL, no unlicensed copyrighted material
- How Sign-Speak tech is integrated — endpoints/SDK used, where IRIS 5 fits (≤1000 chars)
- **Technical verification (one of):** public repo, private repo shared with judges, technical walkthrough, hosted demo, or build explanation checkable against API usage. Source need not be public; a repo link is optional but helps.
- Product feedback questions (API ease of use etc.)
- Project must make **meaningful use of the Sign-Speak API** (IRIS 5 encouraged), be a working prototype, be your own work, and any ASL video/personal data needs consent of the people in it.

## Judging criteria

| Criterion | Weight |
|---|---|
| Impact on the Deaf community | 30% |
| Technical implementation (works when judges try it, sound API integration) | 25% |
| Innovation and creativity | 20% |
| Accessibility and user experience | 15% |
| Demonstration and presentation (video) | 10% |

Ties break on the earlier criterion in that order — impact first.

## The Sign-Speak API (what it actually does)

ASL-focused (American Sign Language → English; not Nigerian Sign Language — say so honestly in the entry). New /v1 REST API at docs.sign-speak.com:

| Endpoint | You send | You get |
|---|---|---|
| `POST /sign/translations` | Sign language video | Text, timed segments, optional SRT/VTT (async: 202, poll/webhook) |
| `POST /sign/generations` | Text / timed segments / caption file | Video of an avatar signing it (async) |
| `POST /audio/transcriptions` | Audio/video with speech | Text, timed segments, optional SRT/VTT (async) |
| `POST /audio/speech` | Text | MP3 audio (the one synchronous endpoint) |
| `POST /realtime/calls` | Live camera over WebRTC | Text events while the user signs |
| `GET /models` | — | Model list |

- **IRIS 5 models:** `iris.5.glimpse` (fastest), `iris.5.glance` (default realtime, best balance), `iris.5.view`, `iris.5.gaze` (most accurate long-form).
- **Latency:** realtime median stop-to-final-caption 0.86s (glimpse) / 1.91s (glance) / 3.37s (gaze). REST: a 10-minute video takes ~82–157s depending on model; a 2-minute video ~46–67s. Short clips (10–20s utterances) are the sweet spot.
- **Pricing (per minute, 1 credit = $0.25):** recognition batch $0.05–$0.30/min by model (glance $0.125), realtime $0.075–$0.60/min (glance $0.25); avatar generation $0.40/min batch; speech-to-text $0.01/min; text-to-speech $0.03/min. The $100 credit ≈ 400 realtime glance minutes or 800 batch glance minutes — far more than a prototype + judging needs. New accounts capped at 10 hours input/month.
- Continuous recognition + Sign Activity Detection available on glance and higher (realtime).
- Legacy API exists at api.sign-speak.com (`POST /recognize-sign`, `X-api-key` header, base64 video) but the hackathon points to the v1 docs — build on v1, confirm auth header format from the docs Authentication page on build day (could not verify the exact v1 header from public pages tonight; do not guess in code — check docs first).

## Concept: CounterTalk — two-way ASL counter for shops, clinics and front desks

**Problem:** A Deaf customer at a pharmacy, clinic desk or shop counter has to type on a phone or write notes; staff reply the same slow way. Voice assistants and service kiosks assume speech.

**App:** One screen, two directions.
1. **Deaf → hearing:** customer signs to the camera (record a short clip, or realtime if WebRTC proves easy) → IRIS 5 (`iris.5.glance`) returns English text shown BIG on screen + spoken aloud via `POST /audio/speech`.
2. **Hearing → Deaf:** staff types or speaks (`POST /audio/transcriptions`) → reply shown as big text AND signed back by the avatar (`POST /sign/generations`).
3. **Quick phrases** for common counter exchanges ("Do you have this in stock?", "Please wait here", "How much is it?") — one tap, instant avatar + text.
4. **Transcript history** of the whole conversation, exportable — useful at clinics.
5. **Judge-friendly demo mode:** "Try it with a sample video" button (consented/public-domain ASL clip) + upload-your-own-video, so judges who don't sign can still verify it works end to end. This protects the 25% technical score.

**Why it fits the criteria:** real daily-life need (30% impact), uses 4 endpoints in one coherent loop (25% technical), two-way counter framing is fresher than another captioning clone (20% innovation), big-text/high-contrast/tap-first UI (15% accessibility), and the demo video tells a 60-second story at a pharmacy counter (10%).

**Honesty notes for the entry:** ASL only (not NSL); prototype, not a certified interpreter; avatar replies are async so text appears first, signing follows.

## Build plan (~2 days, sequenced around other deadlines)

- **Dec 26–27:** Fly.io Hack-mas front-load (its window). IRIS registration + portal activation can happen any evening in 10 minutes once approved — do it early so credit/key are ready.
- **Dec 27 (half day):** IRIS core — record-clip → `/sign/translations` polling → big text + TTS playback; typed reply → `/sign/generations`. Sample-video demo mode.
- **Dec 28–31:** HackTheFashion build/submit (priority). IRIS only in gaps: quick phrases, transcript, polish.
- **Dec 30 evening:** demo video (≤3 min) recorded, repo pushed, live link deployed.
- **Dec 31 morning WAT:** submit IRIS entry (well before Jan 1, 05:59 WAT deadline — entry is final, so check every link first). Keep the live link up through Jan 5.

## Scaffold status

`~/workspace/iris5/` — Express server with server-side API-key proxy stubs for the four endpoints + polling helper, static web shell (camera record, big-text display, reply box, quick phrases, transcript), `.env.example`. Key goes in `.env` as `SIGN_SPEAK_API_KEY` on build day — never in chat, memory, or the repo.

**API key status Dec 27, 2026:** the key is now stored, NOT in `.env`.
Key "CounterTalk-phone" (v1, starts `s8k_`) was created by the user in the
portal Dec 27 ~04:44 WAT and pasted into secure storage on his phone.
It is held by the registered connector `custom.sign-speak` (api_key,
Bearer header, host `api.sign-speak.com`). Helpers in
`~/workspace/custom-connectors/custom.sign-speak/bin/` use it via the
surrogate pattern, so the key value is in no file, argument, env var or
log. Two earlier keys ("CounterTalk", "CounterTalk-live") exist in the
portal but their full values were shown only once at creation and are
now unrecoverable — do NOT try to use them. `GET /v1/models` returns
200 with `iris.5.glance` etc.

**LIVE END-TO-END TEST — DONE Dec 27, 2026 ~04:45–05:00 WAT** (script
`~/workspace/custom-connectors/custom.sign-speak/bin/live_test.py`,
report `/tmp/sign-speak-live-test-report.json`). All four endpoints
verified live with the stored key:
- `GET /v1/models` — 200. iris.5.glimpse/glance/view/gaze active (ase);
  slg.3.md/sm/xs active; asr.1, tts.1 active.
- `POST /v1/sign/translations` — 202, job `slrtx_b06e1a67a35d4483ae25a942b39a4b98`,
  polled to `completed` in ~28s, **confidence 0.924**, 20.02 input seconds.
  Translated text, verbatim: "Guess what? This is a real demonstration
  of this new technology made by the company called Sign-Speak. This is
  one of the best AI models on the market right now. We're trying to
  integrate it with our B2C platform." Four timed segments returned.
  Request shape pinned: JSON only — multipart is rejected (400
  invalid_content_type); `input` must be exactly one of `{file_id}`,
  `{url}` or `{data, mime_type}`. Local files go as base64 `input.data`.
- `POST /v1/audio/speech` — 200, `audio/mpeg`, MP3 12,096 bytes, 2.016s,
  saved `/tmp/sign-speak-test.mp3`. Body is `{"input": text}` ONLY —
  an extra `text` field is rejected (400 invalid_parameter).
- `POST /v1/sign/generations` — 202, job `slggen_211a789a1fd6423f9cebe5ed0d6920c8`,
  completed in ~3s, output 2.85s MP4, 187,963 bytes, 720x512, saved
  `/tmp/sign-speak-avatar-test.mp4`. Body is `{"input": {"text": ...},
  "model": "slg.3.sm"}`. `v2_subj1` is NOT a v1 model (400 invalid_model).
  Output URL is a signed S3 link expiring after 1 hour.
- `POST /v1/audio/transcriptions` — 202, job `asrtx_ec0cc9d8b780472caf062ce3f0f66afd`,
  completed in ~1s, text "Hello. Welcome to the pharmacy counter.",
  2.016 input seconds. Body is `{"model": "asr.1", "input": {"data":
  base64, "mime_type": "audio/mpeg"}, "language": "en"}`.
- **Sample-clip caveat (important for demo mode):** Sign-Speak's own
  landing demo clip (`signcaption-demo.mp4`, 106.54s) is a phone screen
  recording; the signer is a small inset. Translating the whole frame
  completes with EMPTY text on both glance and gaze (verified twice).
  Cropping the inset to full frame (ffmpeg
  `crop=228:193:400:237,scale=456:386`, seconds 5–25) is what produced
  the successful translation above. Demo mode must use a clean
  full-frame signing clip, not the raw landing clip.
- **Credit spent on the whole test session:** ~256s translation input,
  one 2.85s avatar video, a few seconds of speech, one 2s transcription
  — a few dollars at most, single-digit credits of the $100 / 400.
- **`server.js` was fixed Dec 27 to the verified shapes** (JSON
  translate via `input.url`/`input.data`, speech `{"input": text}`,
  generations `{"input": {"text": ...}, "model": "slg.3.sm"}`,
  transcriptions base64 `input.data`, avatar default `slg.3.sm`).
  Node syntax checked. The app has NOT yet been run end-to-end with
  the stored key through its own `/api/*` routes — that is the next
  step, then the demo video and deployment.

**Build log Dec 27, 2026 ~04:15–04:30 WAT (half-day core, DONE):** all four
endpoints wired in `server.js` per docs (base `https://api.sign-speak.com/v1`,
`Authorization: Bearer`, `iris.5.glance`, avatar `v2_subj1`); async 202 jobs
polled server-side; sample-video demo mode (Sign-Speak landing demo clip);
mic reply via transcribe; transcript export. Local tests passed (see README).
Live-API check with a dummy key proved the wiring reaches Sign-Speak and
returned its real 401: **"/v1 accepts only s8k_ keys"** — so the real
CounterTalk key must be an `s8k_` v1 key or live calls will fail the same
way. **Update Dec 27 ~05:00 WAT: the live test is now DONE with key
"CounterTalk-phone" via connector `custom.sign-speak` (see "API key
status" above) — but note `server.js` was built on the WRONG request
shapes (multipart translate, `v2_subj1` avatar) and has since been fixed
to the verified JSON shapes. Nothing submitted, nothing deployed
publicly, only a few dollars of credit spent on the live test.

**App end-to-end through its own `/api/*` routes — DONE Dec 27, 2026
~05:00–05:10 WAT.** `server.js` was rewired to call the stored-key
helper as a subprocess (no key in any file; `.env` does not exist;
`grep` confirms no key value in `~/workspace/iris5/`). Server run
locally on port 3200, every route tested live:
- `GET /api/status` — `{"configured": true, "app": "countertalk",
  "model": "iris.5.glance"}` (verified by a real `GET /v1/models`
  through the helper).
- `GET /api/models` — 200, full model list incl. iris.5.glance.
- `POST /api/sign-translate` (demo mode, `{"videoUrl": landing clip}`)
  — returns the known text verbatim, confidence 0.924, 4 timed
  segments. The server crops the signer inset to full frame first
  (cached `/tmp/countertalk-sample-cropped.mp4`, reusing the live-test
  crop when present). Same result for a multipart file upload of the
  cropped clip.
- `POST /api/sign-generate` (`{"text": "Hello, how can I help you?"}`)
  — `{"videoUrl": "/api/media/…", "duration_sec": 2.5}`; the media
  URL serves a playable MP4, 176,959 bytes, h264 720x512, 2.5s.
  (One transient helper network error on the first generate attempt;
  retried via the same route and succeeded — no code change needed.)
- `POST /api/speech` (same sentence) — 200 `audio/mpeg`, MP3 11,664
  bytes, 1.944s.
- `POST /api/transcribe` (MP3 of that speech) — `{"text": "Hello.
  Welcome to the pharmacy counter."}`.
- Frontend `public/app.js` unchanged — its route shapes (multipart
  video/audio upload, JSON `videoUrl`, JSON `{text}` replies) all still
  work. One route-shape change inside the server only: `translate`
  now also accepts `--url` in the helper (previously `--video` was
  required), and WebM mic audio is converted to MP3 with ffmpeg
  before transcription.
- Credit spent on this app test: two translations, two avatar
  generations, one speech, one transcription — a few dollars at most.

## Deployment — Dec 27, 2026 (Render, free, no card)

**Host picked: Render free web service.** Verified Dec 27, 2026 against
Render's own 2026 docs/pricing: free, NO credit card required, 512 MB
RAM / 0.1 CPU, 750 instance hours/month, Docker deploy from GitHub, env
vars in the dashboard, managed HTTPS. Spins down after 15 min idle
(~1 min cold start on next request); optional free UptimeRobot ping on
`/health` every 14 min keeps it warm through Jan 5.
**Hosts checked and rejected:** Koyeb (new accounts need a card, $29 hold,
Pro $29/month since Feb 2026 Mistral acquisition); Fly.io (dashboard
demands a card for the Free plan — parked Dec 26); Railway trial ($5
credit that runs out); Vercel serverless (10–60s function timeouts cannot
run the ~30s+ translation/avatar polling, nor the Python/ffmpeg helper);
Glitch (no Docker, sleeps, code public by default).

**Repo:** https://github.com/Youngie108/countertalk-iris5 (public, no
secrets — grep-verified; only the `s8k_` prefix is mentioned, never a key
value). Files: `Dockerfile` (node:20-slim + python3 + ffmpeg + curl),
`render.yaml` (free plan, healthCheckPath `/health`, `SIGN_SPEAK_API_KEY`
as `sync: false` secret), `DEPLOY.md` (exact dashboard steps).

**Code changes for deploy:** `server.js` now resolves the helper from
`SIGN_SPEAK_HELPER` env, else vendored `deploy-helper/sign_speak.py`,
else the local connector path; added `GET /health` (`{"ok":true}`).
The vendored helper is dual-mode: `SIGN_SPEAK_API_KEY` env var -> direct
Bearer auth; otherwise the stored connector credential via the surrogate
(local dev only). Verified locally Dec 27: `GET /health` ok, homepage
serves, `GET /api/status` -> `{"configured":true,...}` through the
vendored helper (one transient 60s timeout on the first call, passed on
retry). No Docker binary on this VM, so the image itself was NOT built
locally — first build happens on Render.

**NOT done — live public URL does not exist yet.** Two steps need a
browser and cannot be done from this VM: (1) create the Render account
(sign up with GitHub Youngie108) and the Web Service from the repo;
(2) set `SIGN_SPEAK_API_KEY` in Render. The stored "CounterTalk-phone"
key CANNOT be reused — its value lives only in Muse's secure vault and
cannot be read back. A fresh key must be created in the portal and pasted
into Render in the same session (Sign-Speak shows the full value only
once). Full steps in `DEPLOY.md`. Once deployed, verify on the public
URL: `/health`, `/api/status` configured:true, sample-video translation
(known text, ~0.92 confidence), avatar generation (playable MP4), speech
(MP3). Then record the demo video (script in `demo-video-script.md`),
then submit by Dec 31 (Jan 1, 2027 05:59 WAT).
