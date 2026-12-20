"""Local Vietnamese TTS for the web app (VieNeu-TTS v3 Turbo, CPU/ONNX). Binds to 127.0.0.1 only.
Run: tools/tts/run-server.sh   → POST /speak {"text": "...", "voice": "Trúc Ly"} returns audio/wav.
Also serves the same OpenAI-style routes as the VPS service (POST /v1/audio/speech, GET /v1/voices), which the app uses.
Results are cached on disk by (voice, text), so repeated lines are instant."""
import hashlib, io, pathlib, threading
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from vieneu import Vieneu
from vieneu._v3_turbo_engine import onnx_runtime_lite as _e

HERE = pathlib.Path(__file__).parent
CACHE = HERE / "cache"
CACHE.mkdir(exist_ok=True)
MAX_CHARS = 300

# onnxruntime rejects HF-cache symlinks, so models live as real files under ./models (see samples.py).
_orig = _e.OnnxV3LiteEngine.__init__
def _init(self, *a, **k):
    k.setdefault("codec_dir", str(HERE / "models" / "codec"))
    _orig(self, *a, **k)
_e.OnnxV3LiteEngine.__init__ = _init

tts = Vieneu(mode="v3turbo", onnx_dir=str(HERE / "models" / "onnx_update"))
VOICES = {v[1] for v in tts.list_preset_voices()}
lock = threading.Lock()  # the engine is not thread-safe
app = FastAPI()

class Req(BaseModel):
    text: str
    voice: str = "Trúc Ly"

@app.get("/health")
def health():
    return {"ok": True, "voices": sorted(VOICES)}

class SpeechReq(BaseModel):
    input: str
    voice: str = "Trúc Ly"
    response_format: str = "wav"
    sample_rate: int | None = None  # accepted for compatibility; the local server returns its native rate

@app.get("/v1/voices")
def voices():
    return {"object": "list", "data": [{"id": v} for v in sorted(VOICES)]}

@app.post("/v1/audio/speech")
def speech(r: SpeechReq):
    if r.response_format != "wav":
        raise HTTPException(400, "only wav is supported")
    return speak(Req(text=r.input, voice=r.voice))

@app.post("/speak")
def speak(r: Req):
    text = r.text.strip()
    if not text or len(text) > MAX_CHARS:
        raise HTTPException(400, "text must be 1-%d chars" % MAX_CHARS)
    if r.voice not in VOICES:
        raise HTTPException(400, "unknown voice")
    f = CACHE / (hashlib.sha256(f"{r.voice}\n{text}".encode()).hexdigest()[:32] + ".wav")
    if not f.exists():
        with lock:
            if not f.exists():  # a request queued behind the same line must not synthesize it twice
                audio = tts.infer(text, voice=tts.get_preset_voice(r.voice), show_progress=False)
                buf = io.BytesIO()
                sf.write(buf, audio, tts.sample_rate, format="WAV")
                tmp = f.with_suffix(".tmp")
                tmp.write_bytes(buf.getvalue())
                tmp.replace(f)  # atomic, so a concurrent reader never sees half a file
    return Response(f.read_bytes(), media_type="audio/wav", headers={"Cache-Control": "max-age=86400"})
