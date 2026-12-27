#!/usr/bin/env python3
"""Sign-Speak v1 API helper for CounterTalk (IRIS 5).

Deploy copy of the Sign-Speak v1 helper. Dual auth mode:
  - If SIGN_SPEAK_API_KEY is set in the environment (Render dashboard
    secret), the key is used directly as a Bearer token. The key is
    NEVER committed to the repo; it lives only in the host's secret store.
  - If it is not set (local dev on the Muse VM), the stored connector
    credential is used via the surrogate pattern, exactly like the
    canonical helper.
"""
import argparse, base64, json, os, sys, time, urllib.request, urllib.error

API_KEY = os.environ.get("SIGN_SPEAK_API_KEY") or None

def _surrogate(req):
    sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
    from dynamic_credentials import add_surrogate_to_request
    add_surrogate_to_request(req, "custom.sign-speak", allowed_hosts=HOSTS)

def _read_json(resp):
    return json.loads(resp.read().decode())

BASE = "https://api.sign-speak.com/v1"
HOSTS = ["api.sign-speak.com"]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")

def call(method, path, body=None, raw=False):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if API_KEY:
        req.add_header("Authorization", "Bearer " + API_KEY)
    else:
        _surrogate(req)
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=60) as resp:
            if raw:
                return {"status": resp.status, "content_type": resp.headers.get("Content-Type"), "bytes": resp.read()}
            return {"status": resp.status, "body": _read_json(resp)}
    except urllib.error.HTTPError as e:
        try:
            detail = e.read().decode()[:500]
        except Exception:
            detail = ""
        return {"status": e.code, "error": detail}

def poll(path, job_id, timeout_s=180):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        time.sleep(3)
        r = call("GET", f"{path}/{job_id}")
        if r.get("status") != 200:
            return r
        body = r["body"]
        status = str(body.get("status", "")).lower()
        if status in ("completed", "complete", "succeeded", "success", "done", "finished", "failed", "failure", "error", "cancelled", "canceled"):
            return {"status": 200, "body": body}
    return {"status": 504, "error": "poll timed out"}

def b64_file(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode()

def mime_for(path):
    ext = os.path.splitext(path)[1].lower()
    return {"mp4": "video/mp4", "webm": "video/webm", "mov": "video/quicktime",
            "mp3": "audio/mpeg", "wav": "audio/wav", "m4a": "audio/mp4"}.get(ext.lstrip("."), "application/octet-stream")

def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("models")
    sp = sub.add_parser("speech")
    sp.add_argument("--text", required=True)
    sp.add_argument("--out", default="/tmp/sign-speak-speech.mp3")
    tr = sub.add_parser("translate")
    tr.add_argument("--video", default=None)
    tr.add_argument("--model", default="iris.5.glance")
    tr.add_argument("--url", default=None)
    gn = sub.add_parser("generate")
    gn.add_argument("--text", required=True)
    gn.add_argument("--model", default="slg.3.sm")
    gn.add_argument("--out", default="/tmp/sign-speak-avatar.mp4")
    tc = sub.add_parser("transcribe")
    tc.add_argument("--audio", required=True)
    tc.add_argument("--model", default="asr.1")
    args = p.parse_args()
    if args.cmd == "models":
        print(json.dumps(call("GET", "/models"), indent=2))
    elif args.cmd == "speech":
        # Verified Dec 27: /audio/speech takes {"input": text} ONLY.
        # Unknown field `text` is rejected with invalid_parameter.
        r = call("POST", "/audio/speech", {"input": args.text}, raw=True)
        if r.get("status") == 200 and isinstance(r.get("bytes"), (bytes, bytearray)):
            with open(args.out, "wb") as f:
                f.write(r["bytes"])
            print(json.dumps({"status": r["status"], "content_type": r.get("content_type"), "bytes": len(r["bytes"]), "out": args.out}, indent=2))
        else:
            print(json.dumps({"status": r.get("status"), "error": r.get("error", "")}, indent=2))
    elif args.cmd == "translate":
        if args.url:
            inp = {"url": args.url}
        elif args.video:
            inp = {"data": b64_file(args.video), "mime_type": mime_for(args.video)}
        else:
            print(json.dumps({"status": 400, "error": "--video or --url required"}, indent=2))
            return
        r = call("POST", "/sign/translations", {"model": args.model, "input": inp, "sign_language": "ase", "language": "en"})
        if r.get("status") != 202:
            print(json.dumps(r, indent=2))
            return
        job = poll("/sign/translations", r["body"]["id"])
        body = job.get("body", {})
        print(json.dumps({"status": job.get("status"), "job_id": r["body"]["id"], "job_status": body.get("status"),
                          "text": body.get("text"), "confidence": body.get("confidence"),
                          "segments": body.get("segments"), "input_seconds": (body.get("usage") or {}).get("input_seconds")}, indent=2))
    elif args.cmd == "generate":
        r = call("POST", "/sign/generations", {"input": {"text": args.text}, "model": args.model})
        if r.get("status") != 202:
            print(json.dumps(r, indent=2))
            return
        job = poll("/sign/generations", r["body"]["id"])
        body = job.get("body", {})
        out = body.get("output") or {}
        result = {"status": job.get("status"), "job_id": r["body"]["id"], "job_status": body.get("status"),
                  "duration_sec": out.get("duration_sec"), "file_id": out.get("file_id")}
        if out.get("url"):
            with urllib.request.urlopen(out["url"], timeout=120) as resp:
                data = resp.read()
            with open(args.out, "wb") as f:
                f.write(data)
            result.update({"bytes": len(data), "out": args.out})
        print(json.dumps(result, indent=2))
    elif args.cmd == "transcribe":
        r = call("POST", "/audio/transcriptions", {"model": args.model,
                 "input": {"data": b64_file(args.audio), "mime_type": mime_for(args.audio)}, "language": "en"})
        if r.get("status") != 202:
            print(json.dumps(r, indent=2))
            return
        job = poll("/audio/transcriptions", r["body"]["id"])
        body = job.get("body", {})
        print(json.dumps({"status": job.get("status"), "job_id": r["body"]["id"], "job_status": body.get("status"),
                          "text": body.get("text"), "segments": body.get("segments"),
                          "input_seconds": (body.get("usage") or {}).get("input_seconds")}, indent=2))

if __name__ == "__main__":
    main()
