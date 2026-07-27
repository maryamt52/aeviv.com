# AEVIV

Step 1 of the live movement-correction engine:

- 640×480 browser camera capture
- MediaPipe Pose Landmarker from `@mediapipe/tasks-vision`
- `VIDEO` inference in a Web Worker
- GPU delegate with CPU fallback
- raw, unfiltered 33-landmark skeleton overlay
- live inference FPS

No smoothing, geometry, calibration, phase detection, or coaching rules are included in this step.

Step 2 adds a raw axis-convention scratch harness. It displays live and
baseline-relative `x`, `y`, and `z` values for both normalized image landmarks
and world landmarks. Empirical device findings are recorded in
`AXIS_CONVENTIONS.md`; no axis signs are assumed in biomechanics code.
