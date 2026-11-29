# KICKROLL
Just-Dance-style arm game for rawstyle **kickrolling** (Reckless Raves prototype). Phone browser, static site, HTTPS needed for the camera.
Live: https://loookyceeee.github.io/kickroll/

**How it plays** — a neon coach performs the choreography; move cards scroll along the bottom; copy the coach on the kicks.
Rules (taken from T Money / @tayliisesage footage + kickroll write-ups):
* **steady kicks = BOTH arms together**, up / down alternating each kick (▲ / ▼ cards);
* **kickrolls = fast hand-to-hand L,R,L,R**, one small pump on every roll kick (L / R dots);
* **gold ★ cards** = double points (first kick after a break = overhead + slam, roll-run finishers, phrase starts);
* no kicks = no cards (breakdowns are rests).
Judging: PERFECT ≤70 ms, YEAH ≤120 ms, GOOD ≤180 ms (default is generous: any hand can hit a roll note, one arm alone earns GOOD on a steady kick). **Pro** = right hand on every roll note, both arms together, correct up/down.
Stars (1–5) fill with accuracy; results screen with grade, combo, best score (localStorage).

**Songs** — *Blow Your Head Off* (Infliction, `assets/blow.mp3`, hand-curated chart `charts/blow.js`), a built-in 165 BPM demo, or load your own mp3/wav (auto chart: kick onsets -> tempo grid 140–220 BPM -> 16th-grid aware classification -> steady / roll / overhead moves; kickless sections stay empty).

**Tech** — `js/analysis.js` (kick detection, tempo, chart generator, demo track), `js/pose.js` (MediaPipe Pose Landmarker + arm stroke detector), `js/coach.js` (keyframed neon coach), `js/game.js` (judging/FX), `js/render.js` (lights, cards, HUD), `js/ui.js` (flow). Camera corner preview with skeleton (toggle), calibration, sensitivity + latency sliders, Pro, Either-arm, Reduce flashing.
`tests/` = Playwright scripts (`smoke.py`, `test2.py` charts + judging sims, `strokes2.py` stroke detector, `shots.py` screenshots, `perf.py`), `curate_blow.py` regenerates the curated chart from `tests/data`.
Play-through safety: the screen is kept awake (Wake Lock + keep-alive video, phones otherwise auto-lock ~30 s into a camera-only song), the song always plays to the end of the clip, and the in-game ✕ needs a double tap. `tests/fullrun.py` plays the whole 110 s.
Tags: v1-legs, v2-down-strikes, v3-tmoney-strikes, v4-justdance.
