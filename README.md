# KICKROLL
Mobile-web prototype: an arm-based rhythm game for rawstyle **kickrolling** (drumming your arms on the kicks), for Reckless Raves.
Single static `index.html`. MediaPipe Pose Landmarker (CDN) tracks shoulders/wrists via the phone camera; arm "drum hits" (fast downward wrist strokes) are judged against a chart auto-generated from the kick drums of any mp3/wav (or a built-in 150 BPM demo with kickroll bars).
Lanes: L arm / L+R both arms / R arm. Needs HTTPS for camera. `tests/` = Playwright sanity scripts.
Earlier leg-kick version: tag `v1-legs`.
