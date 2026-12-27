# CounterTalk — IRIS 5 Hackathon entry

Two-way ASL counter for shops, clinics and front desks, built on the Sign-Speak API (IRIS 5).
Deaf customer signs → big English text + spoken voice. Staff types/speaks → big text + signing avatar reply.

Full plan, rules and API notes: [BRIEF.md](./BRIEF.md)

## Run locally

```bash
npm install
npm start              # http://localhost:3200
```

No `.env` is needed and no key is in any file. The server calls the
stored-key helper `~/workspace/custom-connectors/custom.sign-speak/bin/sign_speak.py`
(connector `custom.sign-speak`, key "CounterTalk-phone") as a subprocess;
the key lives only in the secure vault. Without the connector the
Sign-Speak calls return 502; `/api/status` reports `configured: false`.

## Architecture

- `server.js` — Express app. It never holds the API key: every
  Sign-Speak call goes through the stored-key helper
  `~/workspace/custom-connectors/custom.sign-speak/bin/sign_speak.py`
  (connector `custom.sign-speak`) as a subprocess, so the key value is
  in no file, argument, env var or log.
  - `POST /api/sign-translate` → helper `translate` (JSON `input.data`
    base64 for uploads, `input.url` for hosted clips; demo mode
    downloads Sign-Speak's landing clip and translates the signer
    inset cropped to full frame, cached in /tmp — the raw clip
    translates to empty text, see BRIEF.md)
  - `POST /api/sign-generate` → helper `generate` (avatar video, served as `/api/media/:token`)
  - `POST /api/speech` → helper `speech` (MP3)
  - `POST /api/transcribe` → helper `transcribe` (WebM mic audio is converted to MP3 with ffmpeg first)
  - `GET /api/status` — runs a real `GET /v1/models` through the helper; `configured: true` only if it returns 200
- `public/` — single-page shell: camera record, big-text display, reply box, quick phrases, transcript.

## Status

**Built Dec 27, 2026 (build day, half-day core).** All four endpoints wired
per docs.sign-speak.com (base `https://api.sign-speak.com/v1`, auth
`Authorization: Bearer`, model `iris.5.glance`, avatar `slg.3.sm`):
sign-translate (JSON `input.url` or base64 `input.data`), sign-generate
(JSON `{"input": {"text": ...}, "model": "slg.3.sm"}`), speech
(`{"input": text}` → MP3), transcribe (base64 `input.data`, model `asr.1`).
Async 202 jobs are polled server-side (3s interval, 180s cap).
Sample-video demo mode uses Sign-Speak's own public landing demo clip —
see the caveat in BRIEF.md: the raw clip translates to empty text
because the signer is a small inset in a phone screen recording, so
demo mode needs the signer cropped to full frame (or a clean clip).
Staff can reply by typing, quick phrase, or microphone (transcribed).
Transcript export added. Honesty note shown in the UI: ASL only, not a
certified interpreter.

**Tested Dec 27, local only (earlier, pre-rewire):** server starts;
`/api/status` reported `configured:false` with no key and
`configured:true` with a key; all four proxy routes + `/api/models`
returned the expected 503 NOT_CONFIGURED without a key; with a dummy
key they reached the live Sign-Speak API and returned its real 401
(`/v1 accepts only s8k_ keys`) — wiring, base URL and Bearer auth
verified against the live API. Superseded by the app end-to-end test
below: the server no longer reads a key from `.env` at all.

**Live end-to-end test — DONE Dec 27, 2026 ~04:45–05:00 WAT, key
"CounterTalk-phone" via connector `custom.sign-speak`.** All four
Sign-Speak endpoints verified live (full log in BRIEF.md):
`GET /v1/models` 200; translation 202 → completed in ~28s, confidence
0.924, text "Guess what? This is a real demonstration of this new
technology made by the company called Sign-Speak. This is one of the
best AI models on the market right now. We're trying to integrate it
with our B2C platform." (4 timed segments, 20.02 input seconds);
speech 200, MP3 12,096 bytes / 2.016s; avatar generation 202 →
completed, 2.85s MP4 187,963 bytes; transcription 202 → completed,
"Hello. Welcome to the pharmacy counter." Credit spent: a few dollars
at most, single-digit credits of the $100 / 400. `server.js` was fixed
to the exact verified request shapes. The app has since been run
end-to-end with the stored key through its own `/api/*` routes — see
"App end-to-end" in BRIEF.md (all routes pass; demo mode returns the
known text verbatim). No key value is in any file, chat, or the repo;
`.env` is gitignored and does not exist yet.

Still to do before submission (Dec 31): deploy the public link (Render —
repo ready at https://github.com/Youngie108/countertalk-iris5, see
DEPLOY.md; needs a browser for the Render account + a fresh portal key
as the `SIGN_SPEAK_API_KEY` secret, because the vault key value cannot be
read back), verify it live, record the ≤3-min demo video (script in
`demo-video-script.md`), submit. The link must stay up through Jan 5, 2027.
