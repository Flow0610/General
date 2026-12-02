# -*- coding: utf-8 -*-
"""나레이션 생성: Supertonic 3 (sherpa-onnx) 로 줄마다 음성을 만들고,
SenseVoice 음성인식으로 되돌려 읽어 발음이 틀린 줄을 걸러낸다.

사용법:  python3 narrate.py [--voice 8] [--speed 1.12] [--ep 1,2]
모델 경로: 환경변수 TTS_MODEL_DIR, ASR_MODEL_DIR (setup_models.sh 참고)
"""
import argparse, hashlib, json, os, re, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from episodes import EPISODES, SAY_REPLACE  # noqa: E402

CACHE = os.path.join(HERE, "build", "tts")
SR = 44100


def line_texts(line):
    if isinstance(line, dict):
        sub, say = line["sub"], line.get("say")
    else:
        sub, say = line, None
    if say is None:
        say = sub
    say = say.replace("[[", "").replace("]]", "")
    for a, b in SAY_REPLACE:
        say = say.replace(a, b)
    say = say.replace("·", ",").replace("→", ",").replace("\"", "").replace("'", "")
    say = re.sub(r"\s+", " ", say).strip()
    return sub, say


def norm(x):
    return re.sub(r"[^가-힣a-z0-9]", "", x.lower())


def cer(ref, hyp):
    r, h = norm(ref), norm(hyp)
    d = list(range(len(h) + 1))
    for i, c in enumerate(r, 1):
        p = d[:]
        d[0] = i
        for j, e in enumerate(h, 1):
            d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (c != e))
    return d[-1] / max(1, len(r))


def write_wav(path, x, sr=SR):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def read_wav(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768, w.getframerate()


def trim(x, thr=0.008, pad=0.04):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(pad * SR)); b = min(len(x), idx[-1] + int(pad * SR))
    return x[a:b]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", type=int, default=8)
    ap.add_argument("--speed", type=float, default=1.12)
    ap.add_argument("--ep", default="")
    ap.add_argument("--retries", type=int, default=3)
    ap.add_argument("--max-cer", type=float, default=0.12)
    args = ap.parse_args()

    import sherpa_onnx as s
    M = os.environ.get("TTS_MODEL_DIR"); A = os.environ.get("ASR_MODEL_DIR")
    tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
        duration_predictor=f"{M}/duration_predictor.onnx", text_encoder=f"{M}/text_encoder.onnx",
        vector_estimator=f"{M}/vector_estimator.onnx", vocoder=f"{M}/vocoder.onnx", tts_json=f"{M}/tts.json",
        unicode_indexer=f"{M}/unicode_indexer.bin", voice_style=f"{M}/voice.bin"), num_threads=4)))
    rec = None
    if A:
        rec = s.OfflineRecognizer.from_sense_voice(model=f"{A}/model.int8.onnx", tokens=f"{A}/tokens.txt",
                                                   language="ko", use_itn=False, num_threads=4)
    os.makedirs(CACHE, exist_ok=True)
    want = {int(e) for e in args.ep.split(",") if e}
    report = []
    for ep in EPISODES:
        if want and ep["id"] not in want:
            continue
        total = 0.0
        for si, sc in enumerate(ep["scenes"]):
            for li, line in enumerate(sc["lines"]):
                sub, say = line_texts(line)
                key = hashlib.sha1(f"{args.voice}|{args.speed}|{say}".encode()).hexdigest()[:16]
                wav = os.path.join(CACHE, key + ".wav"); meta = wav + ".json"
                if not os.path.exists(meta):
                    best = None
                    for attempt in range(args.retries):
                        g = s.GenerationConfig(); g.sid = args.voice; g.speed = args.speed; g.num_steps = 8
                        g.extra = {"lang": "ko"}
                        a = tts.generate(say, g)
                        x = trim(np.array(a.samples, dtype=np.float32))
                        hyp, c = "", 0.0
                        if rec:
                            st = rec.create_stream(); st.accept_waveform(SR, x); rec.decode_stream(st)
                            hyp = st.result.text; c = cer(say, hyp)
                        if best is None or c < best[1]:
                            best = (x, c, hyp)
                        if c <= args.max_cer:
                            break
                    x, c, hyp = best
                    write_wav(wav, x)
                    json.dump({"say": say, "cer": c, "asr": hyp, "dur": len(x) / SR}, open(meta, "w"), ensure_ascii=False)
                m = json.load(open(meta))
                total += m["dur"]
                flag = "  <-- 확인" if m["cer"] > args.max_cer else ""
                report.append(f"EP{ep['id']:02d} s{si} l{li} cer={m['cer']:.2f} {m['dur']:.1f}s | {say}\n{'':26}ASR: {m['asr']}{flag}")
        report.append(f"== EP{ep['id']:02d} 음성 합계 {total:.1f}s")
    print("\n".join(report))


if __name__ == "__main__":
    main()
