"""
Audition narrator voices.
Records the same two lines in every candidate voice, then writes a small
page you can click through to compare them. Pick one, and it tells you the
single line to change in gen_tts.py.

  python try_voices.py     (or double-click TRY-VOICES.bat)
"""
import asyncio, os, sys, subprocess, html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT  = os.path.join(HERE, "voice-samples")

# Deep, characterful male voices, with the shaping this poem wants:
# slower than speech, pitched down, unhurried.
CANDIDATES = [
    ("Steffan",  "en-US-SteffanNeural",              "-20%", "-8Hz",  "American. Built for narration — the closest thing to an audiobook reader."),
    ("Thomas",   "en-GB-ThomasNeural",               "-18%", "-6Hz",  "British. Older, drier, a little severe."),
    ("Davis",    "en-US-DavisNeural",                "-20%", "-10Hz", "American. The deepest of the set."),
    ("Andrew",   "en-US-AndrewMultilingualNeural",   "-18%", "-7Hz",  "American. Warm and close, like someone telling you this."),
    ("Brian",    "en-US-BrianMultilingualNeural",    "-18%", "-8Hz",  "American. Rich, relaxed, unhurried."),
    ("Ryan",     "en-GB-RyanNeural",                 "-18%", "-6Hz",  "British. What it currently uses."),
    ("William",  "en-AU-WilliamNeural",              "-18%", "-8Hz",  "Australian. Mature and weathered."),
    ("Tony",     "en-US-TonyNeural",                 "-20%", "-6Hz",  "American. More theatrical, more colour."),
    ("Connor",   "en-IE-ConnorNeural",               "-18%", "-6Hz",  "Irish. Lilting, which suits the metre."),
    ("Elliot",   "en-GB-ElliotNeural",               "-20%", "-8Hz",  "British. Quiet and grave."),
]

LINES = [
    ("opening", "Once upon a midnight dreary, while I pondered, weak and weary, "
                "over many a quaint and curious volume of forgotten lore."),
    ("nevermore", "And the Raven, never flitting, still is sitting, still is sitting "
                  "on the pallid bust of Pallas just above my chamber door. "
                  "Quoth the Raven: Nevermore."),
]

def ensure():
    try:
        import edge_tts  # noqa
        return True
    except ImportError:
        print("Installing edge-tts...")
        subprocess.run([sys.executable,"-m","pip","install","edge-tts","--quiet"])
        try:
            import edge_tts  # noqa
            return True
        except ImportError:
            print("Could not install edge-tts. Check the internet connection.")
            return False

async def render(edge_tts, text, voice, rate, pitch, path):
    comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    with open(path,"wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])

async def main():
    import edge_tts
    os.makedirs(OUT, exist_ok=True)
    made = []
    for label, voice, rate, pitch, note in CANDIDATES:
        ok = True
        for tag, text in LINES:
            path = os.path.join(OUT, "%s_%s.mp3" % (label, tag))
            try:
                await render(edge_tts, text, voice, rate, pitch, path)
                if os.path.getsize(path) < 400: raise RuntimeError("empty")
            except Exception as e:
                print("  %-9s failed (%s)" % (label, e)); ok = False; break
        if ok:
            made.append((label, voice, rate, pitch, note))
            print("  %-9s ok" % label)

    rows = "".join(
        '<div class="v"><div class="hd"><b>%s</b><code>%s</code></div>'
        '<p>%s</p>'
        '<div class="pl"><span>opening</span><audio controls preload="none" src="%s_opening.mp3"></audio></div>'
        '<div class="pl"><span>the ending</span><audio controls preload="none" src="%s_nevermore.mp3"></audio></div>'
        '<div class="use">To use this one, set in <code>gen_tts.py</code>:<br>'
        '<code>"narrator": {"voice":"%s", "rate":"%s", "pitch":"%s"}</code></div></div>'
        % (html.escape(l), html.escape(v), html.escape(n), l, l, v, r, p)
        for l, v, r, p, n in made)

    page = """<!doctype html><meta charset="utf-8"><title>Pick a narrator</title>
<style>
body{background:#14120f;color:#e9dfc9;font-family:"Segoe UI",system-ui,sans-serif;
  margin:0;padding:28px 22px 70px}
h1{font-size:23px;margin:0 0 4px}
.sub{color:#8e8574;font-size:14.5px;margin:0 0 26px;max-width:70ch;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px;max-width:1300px}
.v{border:1px solid #3a332d;border-radius:12px;padding:17px 19px;background:#1c1815}
.hd{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.hd b{font-size:19px}
code{background:#241f19;color:#d9a04a;border-radius:4px;padding:1px 7px;font-size:12px}
.v p{color:#b9ad94;font-size:13.5px;line-height:1.55;margin:0 0 14px}
.pl{display:flex;align-items:center;gap:10px;margin-bottom:9px}
.pl span{font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#8e8574;width:82px;flex:0 0 82px}
audio{flex:1;height:34px}
.use{margin-top:12px;padding-top:12px;border-top:1px solid #2c2622;font-size:12px;
  color:#8e8574;line-height:1.9}
</style>
<h1>Pick a narrator</h1>
<p class="sub">The same two lines, in every candidate. Listen to the second clip especially &mdash;
how a voice lands &ldquo;Nevermore&rdquo; tells you more than the opening does.
When you have chosen, copy the line at the bottom of that card into
<code>gen_tts.py</code> and run <b>MAKE-VOICES</b>.</p>
<div class="grid">%s</div>""" % rows

    open(os.path.join(OUT,"pick-a-voice.html"),"w",encoding="utf-8").write(page)
    print("\nDone. Open voice-samples\\pick-a-voice.html and listen.")

if ensure():
    try: asyncio.run(main())
    except Exception:
        import traceback; traceback.print_exc()
input("\nPress Enter to close.")
