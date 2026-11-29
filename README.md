# KICKROLL
Mobile-web prototype: arm-based rhythm game for rawstyle **kickrolling** (drumming your arms on the kicks), for Reckless Raves.
Single static `index.html`. MediaPipe Pose Landmarker (CDN) tracks shoulders/elbows/wrists (waist-up framing, legs ignored). Strokes (forward/air-drum, sweep, side, overhead, small roll pumps) are fused from wrist displacement + depth + elbow angle and judged against a chart auto-generated from the kick drums of any mp3/wav (tempo 140-220 BPM) or a built-in 165 BPM demo with rolls and a kickless breakdown.
Lanes L / L+R / R; note styles STRIKE (big), ROLL (small), OVERHEAD (^). Pro toggle = strict arm + move type. Needs HTTPS for camera.
`tests/` = Playwright sanity scripts. Tags: v1-legs, v2-down-strikes.
