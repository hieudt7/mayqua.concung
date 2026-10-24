"""Generate comparison samples with VieNeu-TTS (local, CPU). Output: samples/<voice>__<line>.wav"""
import sys, time, pathlib
import soundfile as sf
from vieneu import Vieneu

OUT = pathlib.Path(__file__).parent / "samples"
OUT.mkdir(exist_ok=True)
LINES = {
    "doc-de": "Bé hãy đếm xem có bao nhiêu quả chuối nhé!",
    "khen": "Giỏi quá! Hoan hô bé! [cười] Bé làm đúng rồi đó!",
    "dong-vien": "Không sao đâu, mình thử lại nhé! Bé cố lên nào!",
    "ke-chuyen": "Ngày xửa ngày xưa, có một chú thỏ nhỏ sống trong khu rừng xanh. Mỗi sáng, thỏ con chạy ra suối để ngắm cầu vồng.",
    "chao": "Chào Bảo Ngọc! Hôm nay mình cùng chơi nhé!",
}
# onnxruntime rejects HF-cache symlinks ("External data path escapes model directory"), so the models are copied
# as real files into ./models and the codec dir is injected here without patching the installed package.
from vieneu._v3_turbo_engine import onnx_runtime_lite as _e
_orig = _e.OnnxV3LiteEngine.__init__
def _init(self, *a, **k):
    k.setdefault("codec_dir", str(pathlib.Path(__file__).parent / "models" / "codec"))
    _orig(self, *a, **k)
_e.OnnxV3LiteEngine.__init__ = _init

mode = sys.argv[1] if len(sys.argv) > 1 else "v3turbo"
tts = Vieneu(mode=mode, onnx_dir=str(pathlib.Path(__file__).parent / "models" / "onnx_update"))
voices = tts.list_preset_voices()
print("VOICES", voices, flush=True)
names = [v[1] if isinstance(v, (tuple, list)) and len(v) > 1 else v for v in voices]
pick = sys.argv[2:] or [n for n in names][:4]
for name in pick:
    voice = tts.get_preset_voice(name)
    for key, text in LINES.items():
        t0 = time.time()
        audio = tts.infer(text, voice=voice, show_progress=False)
        sr = getattr(tts, "sample_rate", 24000)
        f = OUT / f"{mode}__{name.replace(' ', '_')}__{key}.wav"
        sf.write(f, audio, sr)
        print(f"{f.name}  {len(audio)/sr:.1f}s audio in {time.time()-t0:.1f}s", flush=True)
