"""
Narration for the reader, using Microsoft's neural voices via edge-tts.
Produces one mp3 per line plus word-boundary timings, so the reader can
highlight each word as it is actually spoken.

  pip install edge-tts
  python gen_tts.py
"""
import asyncio, json, os, sys, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
LOG  = os.path.join(HERE, "tts_log.txt")
class Tee:
    def __init__(self,p): self.f=open(p,"w",encoding="utf-8",buffering=1); self.o=sys.__stdout__
    def write(self,x):
        try: self.o.write(x)
        except Exception: pass
        self.f.write(x)
    def flush(self):
        try: self.o.flush()
        except Exception: pass
        self.f.flush()
sys.stdout=Tee(LOG); sys.stderr=sys.stdout

MANIFEST = os.path.join(HERE, "tts_manifest.json")
OUT      = os.path.join(HERE, "raven-audio")

# Two voices, chosen for the parts they play.
#   narrator — low, unhurried, British; carries the poem
#   wren     — a genuine child voice, which is the whole point of her
VOICES = {
    # Steffan is Microsoft's narration voice — deeper and slower than the
    # conversational ones, which is what this poem wants. Run TRY-VOICES to
    # hear the alternatives and change this one line.
    "narrator": {"voice":"en-US-SteffanNeural", "rate":"-20%", "pitch":"-8Hz"},
    "wren":     {"voice":"en-GB-MaisieNeural",  "rate":"+6%",  "pitch":"+12Hz"},
}

def ensure_edge_tts():
    try:
        import edge_tts  # noqa
        return True
    except ImportError:
        print("edge-tts not found — installing…")
        r = subprocess.run([sys.executable,"-m","pip","install","edge-tts","--quiet"],
                           capture_output=True, text=True)
        print(r.stdout[-800:] or "", r.stderr[-800:] or "")
        try:
            import edge_tts  # noqa
            return True
        except ImportError:
            print("ERROR: could not install edge-tts. Check the machine's internet access.")
            return False

async def one(edge_tts, clip, cfg, path):
    """Render a clip and collect word boundaries as we go."""
    words = []
    comm = edge_tts.Communicate(clip["text"], cfg["voice"], rate=cfg["rate"], pitch=cfg["pitch"])
    with open(path,"wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "t": round(chunk["offset"]/10000),      # 100-ns ticks -> ms
                    "d": round(chunk["duration"]/10000),
                    "w": chunk["text"]
                })
    return words

async def main():
    import edge_tts
    clips = json.load(open(MANIFEST, encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    timings, done, failed = {}, 0, 0
    for i, clip in enumerate(clips):
        cfg  = VOICES.get(clip["voice"], VOICES["narrator"])
        path = os.path.join(OUT, clip["id"] + ".mp3")
        if os.path.exists(path) and os.path.getsize(path) > 400:
            done += 1
            continue                                   # resume-safe
        for attempt in range(3):
            try:
                w = await one(edge_tts, clip, cfg, path)
                if os.path.getsize(path) < 400:
                    raise RuntimeError("empty audio")
                timings[clip["id"]] = w
                done += 1
                break
            except Exception as e:
                if attempt == 2:
                    print("  FAILED %s: %r" % (clip["id"], e)); failed += 1
                else:
                    await asyncio.sleep(1.2)
        if (i+1) % 20 == 0:
            print("  %d/%d …" % (i+1, len(clips)), flush=True)
            json.dump(timings, open(os.path.join(OUT,"timings.json"),"w"), separators=(",",":"))
    json.dump(timings, open(os.path.join(OUT,"timings.json"),"w"), separators=(",",":"))
    # Also emit a plain script. A page opened straight off the disk cannot fetch
    # a JSON file (the browser blocks it), but it can always load a script.
    with open(os.path.join(OUT,"timings.js"),"w",encoding="utf-8") as f:
        f.write("window.RAVEN_TIMINGS=")
        json.dump(timings, f, separators=(",",":"))
        f.write(";window.RAVEN_AUDIO_READY=true;")
    print("DONE — %d written, %d failed -> %s" % (done, failed, OUT))

if ensure_edge_tts():
    try:
        asyncio.run(main())
    except Exception:
        import traceback; traceback.print_exc()
else:
    print("skipped")
print("LOG COMPLETE")
