# Steps 1–9 validation record

## Automated checks

- Production TypeScript and Vite build passes.
- MediaPipe remains isolated in the Web Worker; no TensorFlow.js runtime exists.
- All biomechanics metrics consume filtered world landmarks.
- Confidence and out-of-frame failures stop downstream scoring.
- One Euro filter uses real timestamps and reduces deterministic rest jitter.
- Geometry verifies included-angle and anatomical-flexion conventions.
- View fixtures distinguish lateral compression from anterior separation.
- Phase fixtures reject partial reps and count 20 complete cycles exactly.
- Seven labelled metric fixtures trigger the intended rule.
- Good-form fixtures produce no rule.
- Persistence, hysteresis, phase scope, view scope and fail-closed behavior pass.

## Required physical evidence

These checks require a camera, people and recorded clips. They are not replaced
by synthetic tests:

- Record the empirical axis signs in `AXIS_CONVENTIONS.md` on desktop and phone.
- Tune One Euro parameters with live stillness and normal-speed squats.
- Run 10–15 hand-labelled squat videos spanning every fault and good form.
- Measure false positives and missed faults across varied bodies and conditions.
- Confirm at least 20 sustained FPS and thermal stability on a mid-range phone.
- Run adversarial occlusion, lighting, second-person and camera-angle cases.

Until those physical checks pass, Steps 1–9 are implementation-complete and
automated-test-complete, but not clinically or device validated.
