// CounterTalk — IRIS 5 Hackathon entry (build day Dec 27, 2026).
// Express app whose Sign-Speak calls go through the stored-key helper
// (deploy-helper/sign_speak.py, vendored from the connector helper).
//
// Auth, in order:
//   1. SIGN_SPEAK_API_KEY env var (Render dashboard secret) — the key is
//      NEVER in the repo; it is set in the host's secret store only.
//   2. Otherwise (local dev on the Muse VM) the stored connector
//      credential custom.sign-speak via the surrogate pattern.
// This server only spawns the helper as a subprocess and reads its JSON
// stdout / output files; it never sees or logs a credential.
//
// API facts VERIFIED live Dec 27, 2026 (see BRIEF.md live-test log):
//   - Base URL: https://api.sign-speak.com/v1
//   - POST /v1/sign/translations — JSON only. Body:
//     {"model": "iris.5.glance", "input": {"url": "<https mp4>"},
//      "sign_language": "ase", "language": "en"}
//     or for a local file:
//     {"model": ..., "input": {"data": "<base64>", "mime_type": "video/mp4"}, ...}
//     Async: 202, job id "slrtx_...", poll GET /sign/translations/{id}.
//     Result: {status: "completed", text, confidence, segments[],
//     usage: {input_seconds}}.
//   - POST /v1/sign/generations — JSON {"input": {"text": "..."},
//     "model": "slg.3.sm"}. Async 202, poll GET /sign/generations/{id};
//     result output: {url (signed S3, expires in 1h), file_id,
//     duration_sec, mime_type: "video/mp4"}.
//   - POST /v1/audio/transcriptions — JSON {"model": "asr.1",
//     "input": {"data": "<base64>", "mime_type": "audio/mpeg"},
//     "language": "en"}. Async 202, poll same path/{id}.
//   - POST /v1/audio/speech — JSON {"input": "<text>"} ONLY.
//     Synchronous: 200 audio/mpeg MP3.
//   - GET /v1/models lists all models.
//   - Sample clip caveat: Sign-Speak's landing demo clip
//     (signcaption-demo.mp4, 106s) is a phone screen recording; the
//     signer is a small inset, so a whole-frame translation completes
//     with EMPTY text on both glance and gaze. Cropping the inset to
//     full frame (ffmpeg crop=228:193:400:237,scale=456:386, seconds
//     5-25) is what produced the successful translation. Demo mode
//     therefore uses the cropped clip (cached in /tmp), never the raw
//     landing clip.

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { execFile, execFileSync } = require('child_process');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const HELPER = process.env.SIGN_SPEAK_HELPER
  || (fs.existsSync(path.join(__dirname, 'deploy-helper', 'sign_speak.py'))
    ? path.join(__dirname, 'deploy-helper', 'sign_speak.py')
    : '/home/hatch/workspace/custom-connectors/custom.sign-speak/bin/sign_speak.py');
const PORT = process.env.PORT || 3200;
const MODEL = process.env.SIGN_SPEAK_MODEL || 'iris.5.glance';
const AVATAR_MODEL = process.env.SIGN_SPEAK_AVATAR_MODEL || 'slg.3.sm';
const ASR_MODEL = process.env.SIGN_SPEAK_ASR_MODEL || 'asr.1';
const API_BASE = 'https://api.sign-speak.com/v1';
const SAMPLE_VIDEO_URL = 'https://www.sign-speak.com/landing/signcaption-demo.mp4';
const SAMPLE_CROPPED = path.join(os.tmpdir(), 'countertalk-sample-cropped.mp4');

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for binary results (avatar MP4 / MP3) served back to
// the browser as /api/media/:token.
const mediaStore = new Map();
function storeMedia(buffer, contentType) {
  const token = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  mediaStore.set(token, { buffer, contentType });
  return `/api/media/${token}`;
}

function tmpFile(ext) {
  return path.join(os.tmpdir(), `countertalk-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${ext}`);
}

// Run the stored-key helper. No credential is passed: the helper reads
// it from the secure vault via its surrogate. Returns parsed JSON stdout.
function runHelper(args, timeoutMs = 240000) {
  return new Promise((resolve, reject) => {
    execFile('python3', [HELPER, ...args], { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && err.killed) return reject(new Error(`helper timed out after ${timeoutMs / 1000}s`));
      const text = (stdout || '').trim();
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { /* fall through */ }
      if (parsed) return resolve(parsed);
      reject(new Error(`helper failed: ${(err && err.message) || ''} ${(stderr || '').slice(0, 300)} stdout: ${text.slice(0, 300)}`));
    });
  });
}

function upstreamError(res, step, message, status = 502) {
  console.error(`[countertalk:${step}] ${message}`);
  return res.status(status).json({ error: 'UPSTREAM_ERROR', step, message: String(message).slice(0, 500) });
}

// ---- Sample clip: cropped signer inset, cached in /tmp --------------------
// Reuse the cropped clip produced by the Dec 27 live test if it is still
// on disk; otherwise download the landing clip and crop it with ffmpeg.
// Never translate the raw landing clip: it returns empty text.
function prepareSampleClip() {
  if (fs.existsSync(SAMPLE_CROPPED) && fs.statSync(SAMPLE_CROPPED).size > 10000) return SAMPLE_CROPPED;
  const liveTestCropped = '/tmp/signcaption-demo-cropped.mp4';
  if (fs.existsSync(liveTestCropped) && fs.statSync(liveTestCropped).size > 10000) {
    fs.copyFileSync(liveTestCropped, SAMPLE_CROPPED);
    return SAMPLE_CROPPED;
  }
  const raw = path.join(os.tmpdir(), 'countertalk-sample-raw.mp4');
  execFileSync('curl', ['-fsSL', '-o', raw, SAMPLE_VIDEO_URL], { timeout: 120000 });
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '5', '-t', '20', '-i', raw,
    '-vf', 'crop=228:193:400:237,scale=456:386', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', SAMPLE_CROPPED],
    { timeout: 120000 });
  try { fs.unlinkSync(raw); } catch { /* ignore */ }
  return SAMPLE_CROPPED;
}

// ---- Endpoints ------------------------------------------------------------
app.get('/health', (req, res) => res.json({ ok: true, app: 'countertalk' }));

app.get('/api/status', async (req, res) => {
  // Proves the stored key works: a real GET /v1/models through the helper.
  try {
    const out = await runHelper(['models'], 60000);
    const ok = out && out.status === 200 && Array.isArray((out.body || {}).data);
    res.json({ configured: Boolean(ok), app: 'countertalk', model: MODEL, base: API_BASE });
  } catch (err) {
    res.json({ configured: false, app: 'countertalk', model: MODEL, base: API_BASE, error: err.message.slice(0, 200) });
  }
});

app.get('/api/models', async (req, res) => {
  try {
    const out = await runHelper(['models'], 60000);
    if (out.status !== 200) return upstreamError(res, 'models', `Sign-Speak returned HTTP ${out.status}: ${out.error || ''}`);
    res.json(out.body);
  } catch (err) {
    upstreamError(res, 'models', err.message);
  }
});

// Serve a binary result previously produced by the helper.
app.get('/api/media/:token', (req, res) => {
  const item = mediaStore.get(req.params.token);
  if (!item) return res.status(404).json({ error: 'media not found' });
  res.type(item.contentType).send(item.buffer);
});

// Deaf -> hearing: signed video clip -> English text (+ timed segments).
// Accepts multipart `video` file, or JSON { videoUrl } (sample demo mode).
// The sample landing clip is translated as the cropped signer inset.
app.post('/api/sign-translate', upload.single('video'), async (req, res) => {
  try {
    let args;
    let tmp = null;
    if (req.file) {
      tmp = tmpFile(path.extname(req.file.originalname || 'clip.webm').replace(/^\./, '') || 'webm');
      fs.writeFileSync(tmp, req.file.buffer);
      args = ['translate', '--video', tmp, '--model', MODEL];
    } else if (req.body && req.body.videoUrl) {
      if (req.body.videoUrl === SAMPLE_VIDEO_URL) {
        const cropped = prepareSampleClip();
        args = ['translate', '--video', cropped, '--model', MODEL];
      } else {
        args = ['translate', '--url', req.body.videoUrl, '--model', MODEL];
      }
    } else {
      return res.status(400).json({ error: 'video file or videoUrl required' });
    }
    const out = await runHelper(args);
    if (tmp) { try { fs.unlinkSync(tmp); } catch { /* ignore */ } }
    if (out.status !== 200 || !out.text) {
      return upstreamError(res, 'sign-translate', out.error || `translation finished without text (status ${out.status}, job_status ${out.job_status || ''})`);
    }
    return res.json({ text: out.text, model: MODEL, confidence: out.confidence, segments: out.segments });
  } catch (err) {
    return upstreamError(res, 'sign-translate', err.message);
  }
});

// Hearing -> Deaf: typed reply -> avatar signing video.
app.post('/api/sign-generate', async (req, res) => {
  const text = (req.body && req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'text required' });
  const outPath = tmpFile('mp4');
  try {
    const out = await runHelper(['generate', '--text', text, '--model', AVATAR_MODEL, '--out', outPath]);
    if (out.status !== 200 || !out.out || !fs.existsSync(out.out)) {
      return upstreamError(res, 'sign-generate', out.error || `avatar job finished without a video (status ${out.status}, job_status ${out.job_status || ''})`);
    }
    const buf = fs.readFileSync(out.out);
    try { fs.unlinkSync(out.out); } catch { /* ignore */ }
    return res.json({ videoUrl: storeMedia(buf, 'video/mp4'), duration_sec: out.duration_sec });
  } catch (err) {
    return upstreamError(res, 'sign-generate', err.message);
  }
});

// Speak the translated text aloud: text -> MP3 (synchronous endpoint).
app.post('/api/speech', async (req, res) => {
  const text = (req.body && req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'text required' });
  const outPath = tmpFile('mp3');
  try {
    const out = await runHelper(['speech', '--text', text, '--out', outPath]);
    if (out.status !== 200 || !out.out || !fs.existsSync(out.out)) {
      return upstreamError(res, 'speech', out.error || `speech finished without audio (status ${out.status})`);
    }
    const buf = fs.readFileSync(out.out);
    try { fs.unlinkSync(out.out); } catch { /* ignore */ }
    res.type(out.content_type || 'audio/mpeg').send(buf);
  } catch (err) {
    return upstreamError(res, 'speech', err.message);
  }
});

// Staff speaks instead of typing: audio -> text.
// Browser mic recordings arrive as WebM/Opus; convert to MP3 first,
// because the transcription endpoint takes audio/mpeg (verified live).
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'audio file required' });
  let tmp = tmpFile(path.extname(req.file.originalname || 'reply.webm').replace(/^\./, '') || 'webm');
  fs.writeFileSync(tmp, req.file.buffer);
  try {
    const ext = path.extname(tmp).toLowerCase();
    if (!['.mp3', '.wav', '.m4a'].includes(ext)) {
      const converted = tmpFile('mp3');
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-vn', '-c:a', 'libmp3lame', converted], { timeout: 60000 });
      try { fs.unlinkSync(tmp); } catch { /* ignore */ }
      tmp = converted;
    }
    const out = await runHelper(['transcribe', '--audio', tmp, '--model', ASR_MODEL]);
    if (out.status !== 200 || !out.text) {
      return upstreamError(res, 'transcribe', out.error || `transcription finished without text (status ${out.status}, job_status ${out.job_status || ''})`);
    }
    return res.json({ text: out.text });
  } catch (err) {
    return upstreamError(res, 'transcribe', err.message);
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
});

app.listen(PORT, () => {
  console.log(`CounterTalk listening on http://localhost:${PORT} (key via stored connector custom.sign-speak, helper ${HELPER})`);
});
