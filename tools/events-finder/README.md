# Ortho events finder: PARKED by Dr. Mohamed, 2026-12-30
Unfinished draft. Never run on real websites, never scheduled, saved only on branch claude/project-thread-m0bdli, not on main.
- lib.mjs: reads dates, places, titles; removes duplicates; parses a WhatsApp "Export chat" file (drops names and numbers)
- scan.mjs: opens the pages in sources.json, scrolls them, reads text, the AO PDF calendar and English posters (Tesseract, free)
- report.mjs: one report as a GitHub issue, only when something is new. Rows match the EVENTS array of the events page.
- Tests: `npm ci && npm test`. 6 of 7 pass. Known failure: "8:30 PM Cairo time" on a webinar is read as the city Cairo.
To resume: fix that, add a GitHub Actions workflow (test there: this cloud container blocks most of the sites), test on real sites and posters, then a pull request.
Poster source seen: eoa.org.eg shows its events as poster images. internationalconferencealerts.com looks unreliable; do not use it.
