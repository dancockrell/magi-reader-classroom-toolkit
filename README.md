# Magi Reader Classroom Toolkit — Historical Reference

This repository preserves the earlier standalone classroom machinery that grew into [Magi Reader](https://github.com/dancockrell/magi-reader-engine). Magi Reader now targets a polished solo reading experience; its README identifies the redesign and implementation status.

**These classroom and evaluation workflows are superseded as Magi Reader product direction.** The check-in pages, marking console, gradebook, and Apps Script remain here as reusable historical components and development evidence. Their presence does not make them requirements for the current reader. This is a documentation status, not a claim that GitHub has archived the repository.

| File | What it does |
|---|---|
| `raven-reader.html` | Narrated text, word-level highlighting, comprehension passes |
| `Checkin.html` | Student check-in |
| `qr-checkin-display.html` | Projector QR |
| `marking-console.html` | Grades work with no Google account |
| `Code.gs` | Apps Script → Google Sheet |
| `Gradebook.xlsx` | The workbook the Sheet feeds |
| `gen_tts.py` | Narration and word-boundary timings |
| `gen_scenes.py` | Scene art |
| `grade_plates.py` | Batch grading helper |

```
  the reader  ──┬──►  Apps Script  ──►  Google Sheet  ──►  Gradebook
  QR check-in ──└

  without Google:
  the reader  ──►  student file  ──►  marking console
```

Google is optional. The reader and the marking console work alone.

- [`SETUP-GUIDE.md`](SETUP-GUIDE.md) — Part 1 once; Parts 2 and 3 about ten minutes each
- [`NEW-BOOK-PACK-GUIDE.md`](NEW-BOOK-PACK-GUIDE.md) — adding a text

## Narration

`gen_tts.py` drives Microsoft neural voices through `edge-tts`. One mp3 per
line, plus word timings for the highlighter.

Two constraints, so they do not get rediscovered:

1. `edge-tts` emits `audio-24khz-48kbitrate-mono-mp3` and nothing else. The
   artefacts in the current files are a floor. Re-encoding will not help.
2. The endpoint is meant for Edge, not for a third-party tool. For anything
   sold, use paid Azure Speech. Same voices (`en-US-SteffanNeural`,
   `en-GB-MaisieNeural`), up to 48 kHz, with a real licence.

Ten voices were auditioned. Two stayed.

| Role | Voice | Adjustments |
|---|---|---|
| narrator | `en-US-SteffanNeural` | rate −20%, pitch −8 Hz |
| wren | `en-GB-MaisieNeural` | rate +6%, pitch +12 Hz |

`TRY-VOICES.bat` to hear the rest. `MAKE-VOICES.bat` after editing
`tts_manifest.json`.

## Licence

MIT. See [LICENSE](LICENSE).
