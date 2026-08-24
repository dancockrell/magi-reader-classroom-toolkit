"""
Grade the painted plates to midnight.

The plates were generated bright and daylit; the poem is set at midnight in
December, by lamplight. Rather than re-generating them (which needs ComfyUI on
the teacher's machine) each plate is graded here: cooled, darkened, contrast
deepened, a warm pool left where the lamp is, and a vignette closed around the
edge so the eye goes to the subject.

Sources live in plates_src/ and are never modified.
"""
import os, math
from PIL import Image, ImageEnhance, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
SRC  = os.path.join(HERE, "plates_src")
DST  = os.path.join(HERE, "plates_graded")
os.makedirs(DST, exist_ok=True)

# strength, cool-shift, lamp position (x,y as fractions, or None), lamp warmth
#            dark  cool  sat   lamp            warm
GRADE = {
 "cover":  (0.72, 0.30, 0.80, None,            0.00),
 "poe":    (0.86, 0.14, 0.86, None,            0.06),
 # Act I — his study, one lamp, midnight
 "s1":     (0.46, 0.46, 0.62, (0.30, 0.66),    0.55),
 "s2":     (0.52, 0.34, 0.70, (0.72, 0.52),    0.62),
 "s3":     (0.50, 0.44, 0.66, (0.86, 0.62),    0.42),
 # Act II — the door, the dark beyond it
 "s4":     (0.44, 0.50, 0.60, (0.18, 0.60),    0.40),
 "s5":     (0.46, 0.52, 0.58, (0.12, 0.70),    0.38),
 # Act III — the bird is in the room
 "s6":     (0.44, 0.46, 0.62, (0.20, 0.66),    0.44),
 "s7":     (0.42, 0.44, 0.60, (0.22, 0.72),    0.46),
 "s8":     (0.40, 0.46, 0.58, (0.20, 0.74),    0.46),
 # Act IV — it will not leave
 "s9":     (0.40, 0.48, 0.56, (0.24, 0.72),    0.44),
 "s10":    (0.38, 0.50, 0.54, (0.26, 0.70),    0.44),
 "s11":    (0.36, 0.52, 0.52, (0.24, 0.70),    0.42),
 # Act V — nothing is lifted
 "s12":    (0.32, 0.54, 0.48, (0.22, 0.74),    0.40),
 "impact": (0.80, 0.20, 0.84, None,            0.06),
}

def cool(img, amount):
    """Pull the whole frame towards a cold blue-grey. Night is not just dark."""
    r,g,b = img.split()
    r = r.point(lambda v: int(v*(1-0.28*amount)))
    g = g.point(lambda v: int(v*(1-0.10*amount)))
    b = b.point(lambda v: min(255,int(v*(1+0.10*amount))))
    return Image.merge("RGB",(r,g,b))

def radial(size, cx, cy, radius, inner=255, outer=0):
    """A soft radial mask, built small and scaled up — fast and smooth."""
    w,h = size
    sw,sh = 128, max(1,int(128*h/w))
    m = Image.new("L",(sw,sh),outer)
    px = m.load()
    for y in range(sh):
        for x in range(sw):
            dx = (x/sw - cx)
            dy = (y/sh - cy) * (sh/sw)
            d  = math.hypot(dx,dy)/radius
            v  = max(0.0, 1.0 - d*d)
            px[x,y] = int(outer + (inner-outer)*v)
    return m.resize((w,h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(6))

def moonlight(im, strength):
    """Daylight windows are the thing that gives a night scene away.
    Anything brighter than roughly 3/4 white is pulled down and tinted
    cold, so a blown-out window reads as moon on glass instead of noon."""
    if strength <= 0: return im
    g = im.convert("L")
    # mask of the brightest areas, feathered so the edge is not a cut-out
    m = g.point(lambda v: 0 if v < 178 else min(255, int((v-178)*(255/77))))
    m = m.filter(ImageFilter.GaussianBlur(2))
    moon = Image.new("RGB", im.size, (92, 108, 140))
    dim  = Image.blend(im, moon, min(0.92, 0.62 + 0.3*strength))
    dim  = ImageEnhance.Brightness(dim).enhance(1.0 - 0.34*strength)
    return Image.composite(dim, im, m)

def grade(name, im):
    dark, coolness, sat, lamp, warm = GRADE.get(name,(0.5,0.4,0.7,None,0.4))
    im = im.convert("RGB")
    w,h = im.size

    im = moonlight(im, coolness)
    im = cool(im, coolness)
    im = ImageEnhance.Color(im).enhance(sat)
    # deepen: crush the highlights down rather than lowering everything flatly,
    # so the paper keeps its texture instead of turning to grey soup
    im = ImageEnhance.Brightness(im).enhance(dark + 0.10)
    im = ImageEnhance.Contrast(im).enhance(1.18)

    # a cold wash over the top, heaviest at the ceiling
    wash = Image.new("RGB", (w,h), (24,30,52))
    grad = Image.linear_gradient("L").resize((w,h)).point(lambda v: int(v*0.42)+18)
    im = Image.composite(im, Image.blend(im, wash, 0.55), grad)

    # the lamp: a warm pool that survives the darkening
    if lamp and warm > 0:
        m = radial((w,h), lamp[0], lamp[1], 0.42, inner=int(210*warm), outer=0)
        glow = Image.new("RGB",(w,h),(255,196,120))
        im = Image.composite(Image.blend(im, glow, 0.30), im, m)
        # and a small hot core
        m2 = radial((w,h), lamp[0], lamp[1], 0.13, inner=int(190*warm), outer=0)
        im = Image.composite(Image.blend(im, glow, 0.45), im, m2)

    # close the edges down so the eye goes to the middle
    vig = radial((w,h), 0.5, 0.5, 0.92, inner=255, outer=52)
    im = Image.composite(im, ImageEnhance.Brightness(im).enhance(0.42), vig)
    return im

if __name__ == "__main__":
    for f in sorted(os.listdir(SRC)):
        if not f.endswith(".webp"): continue
        name = f[:-5]
        im = Image.open(os.path.join(SRC,f))
        out = grade(name, im)
        out.save(os.path.join(DST,f), "WEBP", quality=82, method=6)
        print(f"{name:8s} {os.path.getsize(os.path.join(SRC,f))//1024:4d}K -> "
              f"{os.path.getsize(os.path.join(DST,f))//1024:4d}K")
