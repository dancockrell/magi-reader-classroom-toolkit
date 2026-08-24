"""Scene plates for the reader, in the same painted style as the guide."""
import json, urllib.request, urllib.error, urllib.parse, time, os, sys

LOG = r"C:\Users\Admin\Downloads\scene_gen_log.txt"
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

PORTS=[8188,8000,8189,7860]
OUT  = r"C:\Users\Admin\Downloads\raven-scenes"
CKPT = "sd_xl_base_1.0.safetensors"

# The poem happens between midnight and dawn in December, lit by one lamp.
# The first pass of these images came back sunny and often left the raven out
# altogether, so both facts are stated hard, in the style and in the negative.
STYLE=("2D illustration, soft watercolour and gouache texture, clean confident linework, "
       "muted palette of charcoal, oxblood, dull gold, moss green and slate blue, "
       "NIGHT SCENE, midnight, deep darkness, lit only by one small oil lamp or a candle, "
       "cold moonlight on the glass, heavy shadow filling the corners, "
       "moody atmospheric lighting, storybook gothic, cinematic wide composition, "
       "painterly, no text, no words, no lettering")
NEG  =("daylight, daytime, sunlight, sunny, bright room, blown out window, overexposed, "
       "white sky, cheerful, warm cosy lighting, empty room with no subject, "
       "text, words, letters, signature, watermark, caption, title, photorealistic, 3d render, "
       "lowres, blurry, deformed hands, extra limbs, extra fingers, ugly, cluttered, "
       "modern clothing, modern objects, cartoon mascot")

# After generating, run grade_plates.py — it grades every plate to midnight and
# re-embeds them. Sources are kept untouched in plates_src/.

SCENES=[
 ("cover", "a large black raven perched on a bare winter branch under a huge pale full moon, "
           "misty night sky, distant dark hills, empty and still"),
 ("poe",   "portrait of a pale gaunt young man from 1845, very high forehead, dark hair swept back, "
           "dark moustache, heavy shadowed eyes, black coat and high white collar, "
           "old daguerreotype mood, plain dark background"),
 ("s1",    "a weary young man in a dressing gown slumped asleep over a pile of old leather books "
           "at a small desk, one guttering candle the only light, tiny black study at midnight, "
           "one closed door in deep shadow, night outside the window"),
 ("s2",    "the last dying embers glowing in a wide stone fireplace, long strange shadows thrown "
           "across a bare wooden floor, an empty armchair, deep cold December night"),
 ("s3",    "heavy purple velvet curtains stirring at a tall dark window, candlelight, "
           "an empty panelled room, unsettling stillness"),
 ("s4",    "seen from behind, a man in a dressing gown holds up an oil lamp in an open doorway, "
           "beyond the door only total blackness, nothing there"),
 ("s5",    "a shuttered lattice window at night from inside a dark room, cold moonlight behind it, "
           "the shadow of something small outside the glass"),
 ("s6",    "a large black raven, wings spread wide, sweeping in through an open window into a dark "
           "panelled chamber at night, and landing on a white marble bust of a helmeted goddess "
           "set on a ledge above the door, papers lifting in the draught, one candle, "
           "the raven large and central in the frame"),
 ("s7",    "a black raven perched on a white marble bust of a helmeted goddess above a door, "
           "a young man below looking up at it, warm lamplight"),
 ("s8",    "a black raven sitting perfectly still on a pale marble bust of a helmeted goddess above "
           "a door, deep black shadow filling the room, one small oil lamp low at the side, "
           "the raven large and central, an oppressive quiet"),
 ("s9",    "a young man sunk deep in a wine coloured velvet armchair staring up at a raven on a bust, "
           "violet cushion, lamplight pooling on the floor"),
 ("s10",   "thick perfumed smoke drifting through a dark chamber, faint suggestion of wings of light "
           "high in the air, a man half rising from his chair, raven watching"),
 ("s11",   "a young man on his feet, arm flung out, shouting up at a black raven on a marble bust, "
           "a storm lashing the window behind him"),
 ("s12",   "a black raven motionless on a pale bust above a door, a single lamp throwing its enormous "
           "shadow across the floor, a figure lying still inside that shadow"),
 ("impact","a black raven silhouette above a scattered collage of old newspapers, a film reel and "
           "a theatre curtain, sepia and slate, symbolic and sparse"),
]

def find():
    for p in PORTS:
        try:
            urllib.request.urlopen("http://127.0.0.1:%d/system_stats"%p,timeout=3); return p
        except Exception: pass
    return None

def wf(pos,neg,seed):
    return {
     "4":{"class_type":"CheckpointLoaderSimple","inputs":{"ckpt_name":CKPT}},
     "5":{"class_type":"EmptyLatentImage","inputs":{"width":1216,"height":704,"batch_size":1}},
     "6":{"class_type":"CLIPTextEncode","inputs":{"text":pos,"clip":["4",1]}},
     "7":{"class_type":"CLIPTextEncode","inputs":{"text":neg,"clip":["4",1]}},
     "3":{"class_type":"KSampler","inputs":{"seed":seed,"steps":30,"cfg":7.0,
          "sampler_name":"dpmpp_2m","scheduler":"karras","denoise":1.0,
          "model":["4",0],"positive":["6",0],"negative":["7",0],"latent_image":["5",0]}},
     "8":{"class_type":"VAEDecode","inputs":{"samples":["3",0],"vae":["4",2]}},
     "9":{"class_type":"SaveImage","inputs":{"filename_prefix":"scene","images":["8",0]}}
    }

def queue(port,w):
    d=json.dumps({"prompt":w}).encode()
    r=urllib.request.Request("http://127.0.0.1:%d/prompt"%port,data=d,
                             headers={"Content-Type":"application/json"})
    try: return json.loads(urllib.request.urlopen(r,timeout=30).read())["prompt_id"]
    except urllib.error.HTTPError as e:
        print("  SERVER:", e.read().decode()[:800]); raise

def wait(port,pid,to=600):
    t=time.time()
    while time.time()-t<to:
        try:
            h=json.loads(urllib.request.urlopen("http://127.0.0.1:%d/history/%s"%(port,pid),timeout=10).read())
            if pid in h: return [im for o in h[pid].get("outputs",{}).values() for im in o.get("images",[])]
        except Exception: pass
        time.sleep(2)
    return []

def fetch(port,im,dest):
    q=urllib.parse.urlencode({"filename":im["filename"],"subfolder":im.get("subfolder",""),
                              "type":im.get("type","output")})
    open(dest,"wb").write(urllib.request.urlopen("http://127.0.0.1:%d/view?%s"%(port,q),timeout=90).read())

def main():
    port=find()
    if not port: print("ERROR: no ComfyUI server"); return
    print("port",port); os.makedirs(OUT,exist_ok=True)
    for i,(name,desc) in enumerate(SCENES):
        pos = desc+", "+STYLE
        print("[%d/%d] %s"%(i+1,len(SCENES),name))
        try: pid=queue(port,wf(pos,NEG,90210+i*613))
        except Exception as e: print("  queue failed",repr(e)); continue
        ims=wait(port,pid)
        if not ims: print("  nothing"); continue
        try:
            fetch(port,ims[0],os.path.join(OUT,"%s.png"%name)); print("  saved",name)
        except Exception as e: print("  fetch failed",repr(e))
    print("DONE ->",OUT)

try: main()
except Exception:
    import traceback; traceback.print_exc()
print("LOG COMPLETE")
