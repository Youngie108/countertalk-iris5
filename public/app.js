// CounterTalk shell logic. Build day wires these calls to the real API
// through the server proxy (key stays server-side).

const QUICK_PHRASES = [
  'Hello, how can I help you?',
  'Please wait here a moment.',
  'Do you have this in stock?',
  'How much is it?',
  'Please write it down for me.',
  'Thank you, have a good day.',
];

const $ = (id) => document.getElementById(id);
const transcript = [];

function addToTranscript(who, text) {
  transcript.push({ who, text, at: new Date().toISOString() });
  const li = document.createElement('li');
  li.innerHTML = `<strong>${who}:</strong> `;
  li.append(document.createTextNode(text));
  $('transcript').appendChild(li);
}

async function checkStatus() {
  try {
    const r = await fetch('/api/status');
    const s = await r.json();
    $('status').textContent = s.configured
      ? 'Connected to Sign-Speak.'
      : 'Demo shell — API key not wired up yet.';
  } catch {
    $('status').textContent = 'Server not reachable.';
  }
}

async function translateClip(blob) {
  $('bigText').textContent = 'Translating your signing…';
  const form = new FormData();
  form.append('video', blob, 'clip.webm');
  try {
    const r = await fetch('/api/sign-translate', { method: 'POST', body: form });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || data.error || 'Translation failed');
    $('bigText').textContent = data.text;
    $('speakBtn').disabled = false;
    addToTranscript('Customer (signed)', data.text);
  } catch (err) {
    $('bigText').textContent = `Could not translate yet: ${err.message}`;
  }
}

async function sendReply(text) {
  const clean = text.trim();
  if (!clean) return;
  $('replyText').textContent = clean;
  addToTranscript('Staff', clean);
  try {
    const r = await fetch('/api/sign-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || data.error || 'Avatar failed');
    if (data.videoUrl) {
      $('avatar').src = data.videoUrl;
      $('avatar').hidden = false;
      $('avatar').play().catch(() => {});
    }
  } catch (err) {
    // Text reply already shown — signing follows when the API is wired.
    console.warn('Avatar reply not available yet:', err.message);
  }
}

// Camera + record (MediaRecorder). Falls back gracefully without a camera.
let recorder = null;
let chunks = [];
async function initCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    $('camera').srcObject = stream;
    return stream;
  } catch {
    $('camera').replaceWith(Object.assign(document.createElement('p'), {
      className: 'hint',
      textContent: 'No camera available — upload a video or try the sample instead.',
    }));
    return null;
  }
}

$('recordBtn').addEventListener('click', async () => {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    $('recordBtn').textContent = '● Record signing';
    return;
  }
  const stream = $('camera').srcObject || (await initCamera());
  if (!stream) return;
  chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => translateClip(new Blob(chunks, { type: recorder.mimeType }));
  recorder.start();
  $('recordBtn').textContent = '■ Stop and translate';
});

$('uploadInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) translateClip(file);
});

// Sample video: Sign-Speak's own public landing demo clip. The server
// downloads it and sends it to /sign/translations, so a judge who does
// not sign can still verify the full loop end to end.
const SAMPLE_VIDEO_URL = 'https://www.sign-speak.com/landing/signcaption-demo.mp4';

$('sampleBtn').addEventListener('click', async () => {
  $('bigText').textContent = 'Translating the sample video…';
  try {
    const r = await fetch('/api/sign-translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoUrl: SAMPLE_VIDEO_URL }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || data.error || 'Sample translation failed');
    $('bigText').textContent = data.text;
    $('speakBtn').disabled = false;
    addToTranscript('Customer (signed, sample video)', data.text);
  } catch (err) {
    $('bigText').textContent = `Could not translate the sample yet: ${err.message}`;
  }
});

$('speakBtn').addEventListener('click', async () => {
  const text = $('bigText').textContent.trim();
  if (!text) return;
  try {
    const r = await fetch('/api/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!r.ok) throw new Error('speech not available yet');
    const url = URL.createObjectURL(await r.blob());
    new Audio(url).play();
  } catch {
    // Fallback: browser speech synthesis so the demo still speaks.
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
});

$('replyBtn').addEventListener('click', () => {
  sendReply($('replyInput').value);
  $('replyInput').value = '';
});

// Staff speaks the reply instead of typing: record mic audio, transcribe
// it with Sign-Speak, then send the text as a signed reply.
let voiceRecorder = null;
let voiceChunks = [];
$('micBtn').addEventListener('click', async () => {
  if (voiceRecorder && voiceRecorder.state === 'recording') {
    voiceRecorder.stop();
    $('micBtn').textContent = '🎤 Speak reply';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    voiceChunks = [];
    voiceRecorder = new MediaRecorder(stream);
    voiceRecorder.ondataavailable = (e) => voiceChunks.push(e.data);
    voiceRecorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const form = new FormData();
      form.append('audio', new Blob(voiceChunks, { type: voiceRecorder.mimeType }), 'reply.webm');
      try {
        const r = await fetch('/api/transcribe', { method: 'POST', body: form });
        const data = await r.json();
        if (!r.ok) throw new Error(data.message || data.error || 'Transcription failed');
        sendReply(data.text);
      } catch (err) {
        $('replyText').textContent = `Could not hear that yet: ${err.message}`;
      }
    };
    voiceRecorder.start();
    $('micBtn').textContent = '■ Stop and send';
  } catch {
    $('replyText').textContent = 'Microphone not available — type your reply instead.';
  }
});

// Export the conversation transcript (useful at clinics / front desks).
$('exportBtn').addEventListener('click', () => {
  const lines = transcript.map((t) => `[${t.at}] ${t.who}: ${t.text}`);
  const blob = new Blob([lines.join('\n') || 'No conversation yet.'], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'countertalk-transcript.txt';
  a.click();
});
$('replyInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('replyBtn').click();
});

for (const phrase of QUICK_PHRASES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = phrase;
  b.addEventListener('click', () => sendReply(phrase));
  $('phrases').appendChild(b);
}

checkStatus();
initCamera();
