# KICKROLL
Just-Dance-style arm game for rawstyle **kickrolling** (Reckless Raves prototype). Phone browser, static site, HTTPS needed for the camera.
Live: https://loookyceeee.github.io/kickroll/

**How it plays (v6)** — Guitar-Hero-style 3D note highway. Only **kicks** and **kickrolls** are charted; breakdowns/builds have no notes and show a hazard-tape **BREAKDOWN – REST** banner.
* **steady kick** = yellow bar across both lanes -> **both arms punch down together** (forward air-drum strike from chest height, like T Money). Up strokes are ignored;
* **kickroll** = blue (L) / pink (R) gems -> **fast hand to hand L R L R**, one small punch per kick. A **KICKROLL!** sign shows ~2 s ahead;
* streak multiplier x1-x4 (every 10 hits), star power (fills on hits, 10 s of 2x), HYPE meter (red/yellow/green), chunky score + 5 stars;
* animated how-to-play (4 pages, shown on first launch, button in the song menu).
Judging: PERFECT <=70 ms, YEAH <=120 ms, GOOD <=180 ms (default: any hand can hit a roll gem, one arm alone earns GOOD on a kick). **Pro** = right hand on every roll gem, both arms together.

**Songs** — *Blow Your Head Off* (Infliction, `assets/blow.mp3`, hand-curated chart `charts/blow.js`), a built-in 165 BPM demo, or load your own mp3/wav (auto chart: kick onsets -> tempo grid 140–220 BPM -> 16th-grid aware classification -> steady / roll notes; kickless sections stay empty).

**Tech** — `js/analysis.js` (kick detection, tempo, chart generator, demo track), `js/pose.js` (MediaPipe Pose Landmarker + arm stroke detector), `js/coach.js` (keyframed neon coach), `js/game.js` (judging/FX), `js/render.js` (stage, 3D highway, gems, camera preview) + `js/hud.js` (HUD, cue/rest banners, hit flames, tutorial demos, main loop), `js/ui.js` (flow). Camera corner preview with skeleton (toggle), calibration, sensitivity + latency sliders, Pro, Either-arm, Reduce flashing.
`tests/` = Playwright scripts (`smoke.py`, `test2.py` charts + judging sims, `strokes2.py` stroke detector, `shots.py` screenshots, `perf.py`), `curate_blow.py` regenerates the curated chart from `tests/data`.
Play-through safety: the screen is kept awake (Wake Lock + keep-alive video, phones otherwise auto-lock ~30 s into a camera-only song), the song always plays to the end of the clip, and the in-game ✕ needs a double tap. `tests/fullrun.py` plays the whole 110 s.
`curate_blow.py` filters the blow chart to the 40-160 Hz kick band and clears hand-marked rest windows. `shots6.py`/`democheck.py`/`camcheck.py` = v6 screenshots, tutorial-pose contact sheets, camera path.
Tags: v1-legs, v2-down-strikes, v3-tmoney-strikes, v4-justdance, v6.
