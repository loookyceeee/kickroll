# KICKROLL
Mobile-web prototype: a Just Dance-style rhythm game for hardstyle/rawstyle kick-rolling (Reckless Raves).
Single static `index.html`. MediaPipe Pose Landmarker (CDN) tracks your legs via the phone camera; kicks are judged against a chart auto-generated from the kick drums of any mp3/wav (or a built-in 150 BPM demo). Needs HTTPS for camera.
`tests/` = Playwright sanity scripts (chart generation, game flow, synthetic kick detection).
