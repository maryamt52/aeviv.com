# AEVIV movement engine

Browser-only, on-device bodyweight-squat assessment built with React, Vite,
MediaPipe Pose Landmarker and a dedicated Web Worker.

## Implemented through §9 Step 9

1. Camera, worker inference, raw skeleton and FPS.
2. Axis-convention scratch harness and device-verification log.
3. Dual One Euro filter banks for rule accuracy and responsive phase detection.
4. Pure geometry primitives and live debug metrics.
5. Two-second neutral calibration and fixed body-scale normalization.
6. Confidence/framing gates and lateral/anterior view validation.
7. Hysteretic squat phase machine and legal-cycle rep counting.
8. Declarative exercise schema and stateful rule engine.
9. Seven view/phase-scoped squat rules with persistence and labelled fixtures.

Production hides diagnostic panels. Add `?debug=1` to the URL to show raw versus
filtered landmarks, axis probe, confidence, view score, calibration, metrics,
phase, rep count and active rule.

## Commands

```bash
npm install
npm test
npm run build
```

See `VALIDATION.md` for the exact automated evidence and the device/video checks
that cannot honestly be certified in a headless build environment.
