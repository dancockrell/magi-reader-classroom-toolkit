# Classroom system — setup guide

> **Legacy classroom guide.** This applies only to the standalone toolkit preserved here. New Magi Reader work follows the [solo-reader direction](https://github.com/dancockrell/magi-reader-engine). Do not use this guide to add assessment, teacher, or submission requirements to that product. See [the repository status](README.md).

Five pieces that fit together:

```
  the reader  ──┐
                ├──►  Apps Script web app  ──►  Google Sheet  ──►  Gradebook
  QR check-in ──┘

  or, with no Google account at all:
  the reader  ──►  students download a file  ──►  Marking console
```

**Every piece is a single HTML file you can open by double-clicking.** No install, no server,
no build step. The Google Sheet is optional — the reader and the marking console work on their
own if you would rather not connect anything.

You need to do **Part 1** once. Parts 2 and 3 take about ten minutes each. Part 4 is optional —
the gradebook works on its own if you would rather not connect anything.

---

## Part 1 · The Google Sheet and the web app

1. Make a new Google Sheet. Name it something like *English 2026 Autumn*.
2. **Extensions → Apps Script**. Delete whatever is in `Code.gs`.
3. Paste in the contents of **`Code.gs`**.
4. Click the **+** next to *Files*, choose **HTML**, name it exactly `Checkin`
   (Apps Script adds the `.html` itself). Paste in the contents of **`Checkin.html`**.
5. Save (the disk icon).
6. In the function dropdown choose **`setupWorkbook`** and press **Run**.
   Google will ask you to authorise it — this is your own script running on your own sheet,
   so approve it. If you see *"Google hasn't verified this app"*, click
   **Advanced → Go to (your project name)**.
7. Go back to the Sheet. You should now have tabs for Setup, Roster, Weights, Assignments,
   Scores, Gradebook, Attendance and so on, and a **Classroom** menu in the toolbar.
8. On the **Setup** tab, change `CheckinSecret` to anything you like. Keep it to yourself.
9. **Deploy → New deployment → Web app**
   - Description: anything
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy, then **copy the Web app URL**. It ends in `/exec`.

> Keep that URL. Everything else needs it.

**Check it works:** in Apps Script, run the function **`selfTest`**. It pushes a fake
attendance check-in, a fake quiz and a fake written answer through the whole pipeline and
then rebuilds the gradebook. Look at the tabs afterwards — you should see the test rows.
Delete them when you are satisfied.

---

## Part 1b · The voices  (do this — it is the single biggest improvement)

The reader will speak using whatever voices the student's browser has. Those range from
acceptable to genuinely bad. You can do much better in five minutes.

1. Put **`MAKE-VOICES.bat`**, **`gen_tts.py`** and **`tts_manifest.json`** in the same folder.
2. Double-click **`MAKE-VOICES.bat`**.
3. It installs `edge-tts`, then records all 209 lines with Microsoft's neural voices —
   a low British narrator for the poem, and a real child voice for Wren.
4. When it finishes you will have a **`raven-audio`** folder. Put that folder next to
   `raven-reader.html`.

That is all. The reader finds it by itself and the badge in the bottom bar changes from
*browser voice* to *recorded voice*.

The recordings also carry **word timings**, so each word lights up exactly as it is spoken.
Without them the reader still follows along, but on an estimate rather than the real thing.

> Needs an internet connection while it runs. If Python is not on your PATH, open Anaconda
> Prompt and run `python gen_tts.py` instead.

---

## Part 2 · The reader

1. Open **`the-raven.html`** in a text editor.
2. Near the top, find:

   ```js
   var CONFIG = {
     API_URL: "",
   ```

3. Put your `/exec` URL between the quotes.
4. Set your class list on the next line so students pick from the right options.
5. Save. Give students the file, or host it anywhere (Google Drive, your school's LMS,
   a shared folder). It is one self-contained file with no dependencies.

You can also skip step 3 and pass the URL in the link instead:

```
the-raven.html?api=https://script.google.com/macros/s/AAAA.../exec&classes=1-A,1-B
```

That way one copy of the file serves every class.

**If you never set an API URL**, the reader still works — at the end it downloads the
student's answers as a file for them to hand in. Nothing breaks.

### Solo reading
A student who is not in your class can open the same file, choose **On my own**, and read it
without giving a name or sending anything anywhere. Add `?solo=1` to the link to skip the
choice entirely. This makes the reader usable as homework, as a library resource, or by a
student catching up.

### One-tap sign-in
If you have set an API URL, the reader fetches your class list and shows students their own
names to tap. No typing, no misspelled names, and the marks land against the right person.
If the list cannot be reached it quietly falls back to typing.

### A link per class
`the-raven.html?api=…&class=1-A` opens straight into that class's list.

---

## Part 3 · QR attendance

1. Open **`qr-checkin-display.html`** in a browser. It works offline; nothing is sent anywhere.
2. Paste your `/exec` URL into the first box.
3. Enter your classes, the period, and the **same secret** you set on the Setup tab.
4. **Generate QR codes**, then **Projector mode**, and put it on the screen.
5. Students open their phone camera, point it at the code, tap their name. Done.

Arrow keys move between classes in projector mode. Escape closes it.

**If your browser refuses to generate the code** (some browsers will not do the security
maths on a local file), use the fallback: in the Sheet, **Classroom → Show today's check-in
links**, copy the line for your class, and paste it into the *"paste a ready-made link"* box.

### About the security
The code changes every day, so yesterday's screenshot will not work tomorrow. That is the
whole of it. Anyone who can see your projector can scan the code, and a student could send a
photo of it to a friend at home. If that matters to you, glance at the room — the system
records the time of every check-in, so a check-in from someone who is not there is visible
in the log.

---

## Part 3b · Student numbers  (this is what makes it survive a real class)

A class of thirty will produce three students called Kevin, one who types `asdf`, one who taps a
friend's name for a laugh, and one who joins twenty minutes late. Names alone cannot cope with
that. Numbers can.

1. In the Sheet, put your school IDs in the **StudentNo** column on **Roster**.
   No IDs? **Classroom → Give everyone a student number** fills the blanks (`1A01`, `1A02`, …).
2. **Classroom → Print the sign-in numbers** gives you a list to read out or hand round once.
3. Students type their number into the reader, and it shows their name back to them:

   > **1A01**  Kevin — Kim Min-jun
   > *Yes, that's me* · *Not me*

They cannot get in without confirming, and they cannot confirm as someone else without
knowing that person's number. The same number is used for the QR check-in, so tapping a
friend's name is no longer possible either.

If the class list cannot be reached, the reader falls back to typing — and marks that
submission **not matched to a number**, so you know to check it. It also refuses obvious
nonsense like `asdf` or `aaaa`.

### What the reader records besides the answers

| Signal | Why it is there |
|---|---|
| **Minutes actually reading** | Distinguishes a student who found it hard from one who did not open it. |
| **Segments left in under 12 seconds** | Clicking through looks exactly like reading, until you look at this. |
| **How sure they were** | Confident and wrong is a different conversation from unsure and right. |
| **Words they looked up** | A free reading diagnostic. Twenty lookups means real effort. |

**Classroom → Anything worth a look?** collects all of that into one list.
None of it is proof of anything, and the report says so.

### Stopping the racing
Add `?strict=1` to the link. Skip-ahead disappears, and **Next** stays locked for 25 seconds
per segment with a quiet progress bar. Use it for the class that needs it and not for the
others.

### Nobody loses their work
The reader saves as they go. If a student refreshes, closes the tab, or the laptop dies, they
are offered *Continue where you left off* when they come back. It expires overnight, and it is
offered rather than applied automatically — on a shared classroom machine, silently restoring
someone else's session would be worse than losing it.

---

## Part 4 · The gradebook

**`Gradebook.xlsx`** is a standalone copy you can use in Excel with no setup at all. Class 1-A
is filled in with sample marks so you can see it working; 1-B and 2-A are deliberately empty.

If you would rather have everything live in one place, the Google Sheet from Part 1 already
contains the same structure and fills itself in from the reader and the QR check-ins. Use
**Classroom → Rebuild Scores + Gradebook** after adding students or assignments.

### Changing the weighting
The **Weights** tab. Edit column B. It must total 100 — the sheet tells you if it does not.
Set a category to 0 to switch it off. Everything recalculates immediately.

### Adding or removing an assignment
Add a row on **Assignments**. In the xlsx, add a matching column on **Scores** with the same
`AssignmentID` in row 1. In the Google Sheet, just run **Classroom → Rebuild**.
To drop an assignment without deleting the marks, untick **Include**.

### Adding or removing a student
Add or delete a row on **Roster**. Untick **Active** to keep a leaver's record without
counting them. In the Google Sheet, run **Classroom → Rebuild** afterwards.

### Changing a whole class at once
The **Classroom** menu has the fast routes:

| Menu item | What it does |
|---|---|
| **Import a class list (paste)** | Paste names straight from a spreadsheet or a document. Handles `Kevin, Kim Min-jun`, tab-separated, `1-A, Kevin, Kim Min-jun`, or just a list of nicknames. Asks whether to replace the class or add to it, and updates your class list on the Setup tab. |
| **Copy a class into a new one** | Duplicates a roster into a new class name — for a new term, or when a class splits. |
| **Activate / archive a whole class** | Ticks or unticks Active for everyone in a class in one go. Archived students keep their records but drop out of the grade. |
| **Mark a whole class present today** | Roll-call fallback for when the QR codes are not practical. Marks everyone present, then you delete the rows for anyone who was not. |

### Classes that meet a different number of days
Nothing special to do. Attendance is measured against the **Sessions** tab — one row per
lesson you actually hold. A class that meets once a week simply has fewer rows, and its
students are measured against their own sessions, not against a five-day class.

Attendance % also only counts sessions **up to the last date anyone checked in**, so it does
not punish everyone for lessons that have not happened yet.

### Weighted and unweighted
The gradebook shows both, side by side, plus the **Difference** between them. That column is
worth a look — it tells you how much your weighting is actually moving each student's grade
compared with a flat average of everything.

---

## Part 5 · Marking without a Google account

Open **`marking-console.html`**. Drag in the `.json` files students downloaded. That is the
whole setup.

You get one row per submission: number, name, class, result, minutes, and any flags worth a
look. Click a row to read the whole paper with the key ideas highlighted inside the student's
own words, what they missed, how sure they felt, and how long they spent on each part. Type
marks in, then **Export CSV** for your own gradebook.

Nothing is uploaded. The page reads the files on your machine and forgets them when you close
it. Use it for homework, for a class that has no accounts, or when you simply do not want to
set up the Sheet.

---

## Where the student answers land

| Tab | What is in it |
|---|---|
| **Submissions** | One row per completed reading. Score, percent, minutes spent. |
| **QuizDetail** | Every multiple-choice answer, green if right, red if wrong. |
| **WrittenAnswers** | Every written answer, with the key ideas the student hit **bolded inside their own text**, the ideas they missed listed beside it, a coverage percentage, and a colour band. |

Submissions also carry two things worth a look:

- **Confidence.** Students rate how sure they are of each written answer. A student who is
  confident and wrong needs a different conversation from one who is unsure and right, and
  that gap is usually invisible.
- **Words looked up.** Every glossary word a student hovered. It is a free reading diagnostic —
  a student who looked up twenty words was working much harder than the marks suggest.

The **WrittenAnswers** tab is the one built for speed. Rows are green, amber or red depending
on how many of the expected ideas appear. Read the green ones fast, spend your time on the
amber, and look properly at the red. There is a **Teacher mark** column at the end — whatever
you type there is what the gradebook uses.

> The colour is a reading aid, not a grade. A student can hit every keyword and still write
> nonsense, and a good answer can use words the machine never thought of. It sorts your pile;
> it does not mark it for you.
