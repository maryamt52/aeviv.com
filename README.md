# AEVIV

Step 1 of the live movement-correction engine:

- 640×480 browser camera capture
- MediaPipe Pose Landmarker from `@mediapipe/tasks-vision`
- `VIDEO` inference in a Web Worker
- GPU delegate with CPU fallback
- raw, unfiltered 33-landmark skeleton overlay
- live inference FPS

No smoothing, geometry, calibration, phase detection, or coaching rules are included in this step.
