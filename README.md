# Lexica GRE — Vocabulary Trainer

A fast, fully **offline** GRE vocabulary trainer with a light glassmorphic UI, built on the GregMat word groups. No build step, no server, no dependencies — just open `index.html` in a browser.

**916 words · 30 groups · 853 with synonyms · 916 with examples**

## Features

The app is organised as a dashboard with five study modes:

1. **Vocabulary Flashcards** — pick any group(s) and study at your own pace. Each card shows the word; flip it to reveal the meaning and synonyms. Optional shuffle and keyboard controls (`←` / `→` to move, `Space` to flip).
2. **Random Practice** — deal a random set of cards (choose the count) across the groups you select, e.g. 30 cards from Groups 2, 15 & 25. A fresh random set every run.
3. **Reverse Practice** — the mirror drill: read the meaning first, then recall the word and its synonyms. Trains active production, not just recognition.
4. **Synonym Challenge** — a timed quiz. See a word and pick the correct synonyms from 6 options. Configure the number of questions, the number of correct options per question, and which groups to draw from. 30 seconds per question, then a score and a full answer review.
5. **Word Challenge** — the same engine flipped: read a definition and choose the matching word(s) from 6 options. Timed, scored, with review.

## Getting started

Just open the app — it runs entirely client-side:

```bash
# Option 1: open the file directly
# double-click index.html, or:
start index.html          # Windows
open index.html           # macOS

# Option 2: serve locally (any static server works)
python -m http.server 8000
# then visit http://localhost:8000
```

## Project structure

```
index.html          Shell + top navigation
css/styles.css      Light glassmorphic theme
js/data.js          Generated dataset (embedded as a JS global)
js/core.js          Router, shared UI helpers (group picker, steppers, toast)
js/flashcards.js    Sections 1–3 (learn, random practice, reverse)
js/quiz.js          Sections 4–5 (synonym & word challenges: timer, scoring, review)
js/app.js           Dashboard + bootstrap
build_data.py       Regenerates js/data.js from the source spreadsheet
Resources/          Source GregMat wordlist spreadsheets
```

## Updating the word data

The word data lives in `js/data.js` as a plain JavaScript global (so the app works from `file://` with no fetch/CORS issues). To regenerate it from the spreadsheet:

```bash
pip install openpyxl
python build_data.py
```

This reads `Resources/GregMat_900_Wordlist_Combined.xlsx` and merges example sentences from `Resources/examples_all.json` (or any `Resources/examples_*.json`), then rewrites `js/data.js`.

## Credits

Vocabulary content is based on the **GregMat** GRE word groups. This project is for personal study use.
