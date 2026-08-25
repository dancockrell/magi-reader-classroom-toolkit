# Raven Classroom

The engine behind the reader apps — *The Raven*, *The Gift of the Magi*,
*The Long Night* — plus the classroom machinery that turns a reading into
a graded assignment.

Every piece is **a single HTML file you can open by double-clicking**. No
install, no server, no build step.

## What's here

| File | What it does |
|---|---|
| `raven-reader.html` | The reader itself — narrated text, word-level highlighting, comprehension passes |
| `Checkin.html` | Student check-in page |
| `qr-checkin-display.html` | Projector view: a QR code students scan to check in |
| `marking-console.html` | Grades submitted work with no Google account required |
| `Code.gs` | Apps Script web app that writes results to a Google Sheet |
| `Gradebook.xlsx` | The gradebook the Sheet feeds |
| `gen_tts.py` | Generates narration and word-boundary timings |
| `gen_scenes.py` | Generates scene art |
| `grade_plates.py` | Batch grading helper |

## How the pieces fit

```
  the reader  ──┐
                ├──►  Apps Script web app  ──►  Google Sheet  ──►  Gradebook
  QR check-in ──┘

  or, with no Google account at all:
  the reader  ──►  students download a file  ──►  marking console
```

The Google side is **optional**. The reader and the marking console work
standalone if you would rather not connect anything.

## Getting started

- [`SETUP-GUIDE.md`](SETUP-GUIDE.md) — do Part 1 once; Parts 2 and 3 take
  about ten minutes each
- [`NEW-BOOK-PACK-GUIDE.md`](NEW-BOOK-PACK-GUIDE.md) — how to add a new text

## Narration

`gen_tts.py` currently drives Microsoft neural voices through `edge-tts`,
which produces one mp3 per line plus word-boundary timings that let the
reader highlight each word as it is spoken.

**Two known constraints, recorded here so they are not rediscovered:**

1. `edge-tts` emits `audio-24khz-48kbitrate-mono-mp3` and offers no other
   format. The compression artefacts in the current narration are a floor,
   not a setting — re-encoding cannot improve them.
2. It reaches an endpoint intended for the Edge browser rather than for
   third-party programmatic use. For anything distributed commercially,
   the paid Azure Speech service carries the same voices
   (`en-US-SteffanNeural`, `en-GB-MaisieNeural`) at up to 48 kHz with
   clear licensing.

## Voices

Ten were auditioned; two were kept.

| Role | Voice | Adjustments |
|---|---|---|
| narrator | `en-US-SteffanNeural` | rate −20%, pitch −8 Hz |
| wren | `en-GB-MaisieNeural` | rate +6%, pitch +12 Hz |

Run `TRY-VOICES.bat` to hear the alternatives; `MAKE-VOICES.bat` regenerates
narration after editing `tts_manifest.json`.

## Licence

MIT for the code. See [LICENSE](LICENSE).

Generated images and audio are not covered. Narration goes through edge-tts,
whose Microsoft endpoint terms do not permit redistribution. See
[LICENSE-ASSETS](LICENSE-ASSETS).
