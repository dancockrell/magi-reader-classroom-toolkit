# Adding another book

> **Legacy classroom guide.** This applies only to the standalone toolkit preserved here. New Magi Reader work follows the [solo-reader direction](https://github.com/dancockrell/magi-reader-engine). Do not use this guide to add assessment, teacher, or submission requirements to that product. See [the repository status](README.md).

The reader is built in two halves. The **engine** — reading modes, the guide, voices,
grading, the storyboard, the Sheets connection — never changes. The **book pack** is the
part you write. Everything for *The Raven* sits between two clearly marked comment blocks
near the bottom of `raven-reader.html`.

To add *The Tell-Tale Heart*, or *Frankenstein*, or a poem you like, you write four things:

1. **Plates** — one painted illustration per segment
2. **Text units** — the actual writing, with glossary marks
3. **A teaching layer** — what the guide says, and the questions
4. **A guide voice** — how your character talks

Nothing else needs touching.

---

## 1 · Plates

One image per segment, plus a cover. Same aspect (16:9 works well). Generate them, draw
them, or use public-domain scans.

Convert them to data URIs so the file stays self-contained:

```python
import base64, glob, os
from PIL import Image
out = []
for p in sorted(glob.glob("plates/*.png")):
    name = os.path.splitext(os.path.basename(p))[0]
    im = Image.open(p).convert("RGB")
    im = im.resize((1024, int(1024*im.height/im.width)), Image.LANCZOS)
    im.save("tmp.webp", "WEBP", quality=74, method=6)
    b64 = base64.b64encode(open("tmp.webp","rb").read()).decode()
    out.append('  %s:"data:image/webp;base64,%s"' % (name, b64))
open("plates.js","w").write("var PLATES = {\n" + ",\n".join(out) + "\n};\n")
```

Aim for **under 80 KB per plate**. Fifteen plates at that size keeps the whole file near
1 MB, which opens fine on a school laptop.

Then say which effects drift over each one:

```js
var FX = {
  cover:['mist','stars'],
  ch1:['ember','flicker'],     // firelight: drifting sparks + an unsteady candle
  ch2:['dust'],                // still interior: slow motes
  ch3:['mist']                 // outdoors or dreamlike: creeping fog
};
```

Available: `ember`, `dust`, `mist`, `stars`, `flicker`. Leave the list empty for no motion.

---

## 2 · Text units

The book itself. One object per segment.

```js
var TEXT_UNITS = [
{
 id:"ch1", scene:"ch1", act:"Act I — The Bet", num:1,
 title:"An Old Man's Eye",
 caption:"Interior. Night. A lantern, barely open.",
 stanzas:[
   "TRUE!—nervous—very, very dreadfully nervous I had been and am;\n"+
   "but why will you say that I am {mad|crazy, insane}?"
 ],
 para:"He insists he is not mad. He says his senses became <b>sharper</b>, not weaker.",
 gloss:[["mad","crazy, insane"],["dreadfully","very, terribly"]]
}
];
```

**Glossary marks.** Write `{word|meaning}` inside the text. The engine turns it into a
hoverable amber word automatically. Put the same pairs in `gloss` and they also appear as
chips under the passage.

**Reading 1 needs no extra work.** The engine splits your `stanzas` on line breaks and plays
them one line at a time. Break your lines where you want the reading to breathe.

Info panels (author biography, historical context, cultural impact) use `type:"info"` and
raw HTML instead of `stanzas`:

```js
var TEXT_INFO = {
  author:{ id:"author", scene:"author", type:"info", act:"The Author",
           title:"Who wrote this", caption:"1809 — 1849",
           html:'<p class="para">…</p><ul class="tl"><li><b>1841</b><span>…</span></li></ul>' }
};
```

---

## 3 · Teaching layer

This is where the pedagogy lives, and it is deliberately separate from the text — so the
**same book can carry different teaching layers for different levels**. Write one for your
A2 class and one for your B2 class, and swap which one loads.

```js
var TEACHING = {
 ch1:{
   watch:"He starts by insisting he isn't mad. Watch how hard he works at it.",
   focus:"Listen for what he claims happened to his senses.",
   debrief:{ ok:"Right — sharper, not weaker. That's the whole trick of the story.",
             no:"He says his senses became sharper. Read the second line again." },
   writeIntro:"Two parts here. What he claims, and whether you believe him.",

   mc:[
    { q:"What does he say happened to his senses?",
      opts:["They got weaker","They got sharper","They disappeared","They confused him"],
      correct:1,
      fb:"'The disease had sharpened my senses.' He offers it as proof of sanity — "+
         "which is exactly what makes us doubt him." }
   ],

   sa:{ q:"He spends the opening insisting he is not mad. Does that make you trust him more, or less?",
        hint:"Think about how a calm person would answer that question.",
        minWords:20,
        core:[ ["mad","insane","crazy"], ["trust","believe","doubt"], ["because","think","opinion"] ],
        support:["nervous","calm","denies","protest","proof","senses"],
        phrases:["does not sound calm","trying too hard"] }
 }
};
```

### Writing fair questions

The multiple-choice questions are **attention checks, not exams**. Anyone who actually read
that segment should get them. If a question needs them to hold three earlier segments in
their head, it belongs in the written pass instead.

- One or two per segment. Four options. One clearly right.
- Wrong options should be *plausible*, not silly — silly options teach nothing.
- Write the `fb` feedback as teaching, not scoring. It fires whether they were right or wrong.

### Writing keyword tiers

This is what makes marking fast, so it is worth care.

- **`core`** — the ideas an answer must contain. Group synonyms in an array; any one counts.
  Coverage is measured against `core` alone.
- **`support`** — good detail that earns a small bonus but is never required.
- **`phrases`** — multi-word ideas worth flagging when they appear.

Keep `core` to **three or four entries**. More than that and almost every real answer lands
in the red band, which makes the colour useless.

Generate synonyms generously. A student who writes "scared" should not be marked down
against "afraid".

> The colours sort your marking pile. They do not mark it. A student can hit every keyword
> and write nonsense, and a thoughtful answer can use words you never predicted. Build the
> lists to be *useful*, not *authoritative*, and always read the red ones properly.

---

## 3b · Act recaps

Every ordinary question asks about the segment in front of the student. A recap asks them to
hold two or three segments together, which is a harder and more useful thing. Put one at the
close of each act.

```js
var RECAPS = {
 ch3:{
   label:"Looking back — Act I",
   q:"Across these first three parts, what has actually happened?",
   opts:["…","…","…","…"], correct:1,
   fb:"Almost nothing has happened. And it works.",
   wren:"Three verses. A noise and a curtain. And you're already uneasy."
 }
};
```

Keyed by the id of the **last segment of the act**. The engine renders it in a different
colour, blocks moving on until it is answered, and lets the guide say `wren` instead of her
usual praise line.

Aim for questions that are impossible to answer from one segment alone.

## 3c · What she does while it plays

Reading 1 is a screening, and the guide watches it with the student. Two pieces:

```js
var GUIDE_PRESHOW = [
  {state:'happy',   text:"Right. This is The Raven. Eighteen forty-five…"},
  {state:'talk',    text:"The man who wrote it was Edgar Allan Poe…"},
  {state:'hush',    text:"Okay. Quiet now."}
];

var WREN_REACTIONS = {
  ch1:[ {at:0, state:'watch'},
        {at:2, state:'lean'},
        {at:5, state:'moved', line:"That one. Every time."} ]
};
```

`at` is a **line index inside that segment**, counting non-blank lines across all its stanzas.
Reactions past the end of a segment are skipped, so you cannot break it by guessing.

Expressions available: `idle talk happy delight impatient think spooked sad sulk
watch lean hush moved tense knowing ache`.

Use `line` sparingly — perhaps twice per segment. A whisper during the reading is powerful
precisely because it is rare, and it never interrupts the narration.

## 4 · The guide

Your character. Keep the shape, change the person.

```js
var GUIDE_VOICE = {
  name:"Wren",
  hello:"…",
  passIntro:{ 1:"…", 2:"…", 3:"…" },
  praise:["Yes! Told you.","Right. Good."],
  nudge:["No — go back and look."],
  end:{ 1:"…", 2:"…", 3:"…" }
};

var WREN_LINES = {
  ch1:{ watch:"…", focus:"…", ok:"…", no:"…", write:"…" }
};
```

`WREN_LINES` overrides the neutral lines in `TEACHING`, so you can keep one plain teaching
layer and give it different personalities.

### On writing a guide who works

The character is doing real pedagogical work: students attach to her, and through her, to
the book. That only happens if she reads as a person.

- **Enthusiasm is the baseline, not the joke.** She loves this book. That is the engine.
- **Impatience is the texture.** She hurries you, interrupts herself, sulks for one line
  and gets over it. Small imperfections are what make her real.
- **Never sarcastic at the reader.** Her edge points at the text, the author, or herself.
- **Understate praise.** "Yeah. That's it." lands better than "Amazing work!"
- **Let her admit things.** That a bit scares her. That she has read it too many times.
- **No catchphrases.** Repetition is what makes a mascot instead of a person.
- **Keep her vocabulary at your students' level** even when her attitude isn't.

### Re-rigging her face

If you swap her portrait, the vector features need new coordinates. Measure the new artwork
and update `RIG.ANCHORS`:

```js
ANCHORS:{
  eyeL:{cx:122, cy:166, rx:27, ry:21},   // her right eye, screen left
  eyeR:{cx:207, cy:166, rx:31, ry:23},
  mouth:{cx:165, cy:226},
  blushL:{cx:112, cy:203}, blushR:{cx:216, cy:206},
  markX:306, markY:104                    // put marks over background, not hair
}
```

Coordinates are in the portrait's own pixel space. **Paint out the original mouth** before
you overlay the vector one, or you get two. Leave the eyes alone — the eyelids sit over them
and are clipped to the socket, so the painted eyes still show through.

---

## 4b · Recording the voices

Add every new line to `tts_manifest.json` and re-run `MAKE-VOICES.bat`. The ids must match
what the reader asks for:

| Clip | Id |
|---|---|
| A line of the text | `n_<unitId>_<lineIndex>` |
| Pre-show beat | `g_pre<n>` |
| Her per-segment lines | `w_<unitId>_watch` `_focus` `_ok` `_no` `_write` |
| A whispered aside | `wh_<unitId>_<at>` |
| Framing | `g_hello` `g_pass1..3` `g_end1..3` `g_praise<n>` `g_nudge<n>` |

Two voices are configured in `gen_tts.py`. Change them there — `en-GB-MaisieNeural` is a
child voice, which is most of why the guide works.

Missing recordings are not an error. Anything without a clip falls back to the browser voice
for that line only.

## 5 · Wiring it up

```js
var BOOK = {
  meta:{ title:"The Tell-Tale Heart", author:"Edgar Allan Poe", year:"1843",
         subtitle:"An Illustrated Reading", blurb:"…" },
  guide:{ name:GUIDE_VOICE.name, art:GUIDE_ART, hello:GUIDE_VOICE.hello,
          passIntro:GUIDE_VOICE.passIntro, praise:GUIDE_VOICE.praise,
          nudge:GUIDE_VOICE.nudge, end:GUIDE_VOICE.end },
  scenes: PLATES,
  order: ["author","ch1","ch2","ch3","impact"],   // the order students walk through
  text: /* merge of TEXT_UNITS and TEXT_INFO */,
  teaching: TEACHING
};
```

`order` is the whole structure. Put the author panel first if you want context before the
text, or last if you want the story to hit cold.

**No other change is needed.** The three reading modes, the guide, the voices, the
storyboard, the grading and the Google Sheets connection all work off `BOOK`.

---

## A sensible amount of content

*The Raven* pack is 14 segments and runs about an hour across all three readings —
roughly 15 minutes to watch, 25 to answer, 20 to write.

For a novel, don't adapt the whole thing. Pick 12–16 segments that carry the spine of it.
More than about 20 and the third reading becomes homework nobody finishes.

---

## Checking your pack before class

1. Open the file. Any pack error shows up immediately in the browser console.
2. Walk Reading 1 end to end. Every plate should load and every line should appear.
3. Answer every question in Reading 2 deliberately wrong, then deliberately right. Check the
   guide's `ok` and `no` lines both make sense.
4. In Reading 3, write one strong answer and one weak one for each question, and check the
   coverage bands land where you expect. **This is the step people skip, and it is the one
   that decides whether your marking is actually faster.**
5. Submit once with the API URL set, and look at the `WrittenAnswers` tab.
