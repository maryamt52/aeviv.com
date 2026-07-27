import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AXIS_PROBE_LANDMARKS,
  formatAxisValue,
  readAxisProbe,
  type AxisProbeSnapshot,
} from './movement/debug/axisConventionHarness';
import { CameraError, startCamera, stopCamera } from './movement/runtime/camera';
import { startFrameLoop } from './movement/runtime/loop';
import type { PoseWorkerMessage } from './movement/runtime/types';
import { drawSkeletonComparison } from './movement/ui/drawSkeleton';
import { createSmoothingBanks } from './movement/signal/smoother';
import { DataQualityTracker, gateLandmarks } from './movement/signal/confidence';
import { computeBodyScale } from './movement/signal/scale';
import { computeMetrics } from './movement/engine/metrics';
import { Calibrator, type CalibrationResult } from './movement/engine/calibration';
import { validateView } from './movement/engine/viewValidator';
import { SquatPhaseMachine } from './movement/engine/phaseMachine';
import { RuleEngine } from './movement/engine/ruleEngine';
import { squat } from './movement/exercises/squat';
import type { View } from './movement/exercises/schema';

type AppState = 'idle' | 'starting' | 'running' | 'error';
const DEBUG_ENABLED =
  import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const stopLoopRef = useRef<(() => void) | null>(null);
  const fpsWindowRef = useRef<number[]>([]);
  const probeIndexRef = useRef(0);
  const probeBaselineRef = useRef<AxisProbeSnapshot | undefined>(undefined);
  const banksRef = useRef(createSmoothingBanks());
  const qualityRef = useRef(new DataQualityTracker());
  const calibratorRef = useRef(new Calibrator(squat.calibration.durationMs));
  const calibrationRef = useRef<CalibrationResult | undefined>(undefined);
  const phaseRef = useRef(new SquatPhaseMachine());
  const rulesRef = useRef(new RuleEngine());
  const previousMetricsRef = useRef<Record<string, number> | undefined>(undefined);
  const previousTimestampRef = useRef<number | undefined>(undefined);
  const selectedViewRef = useRef<Exclude<View, 'either'>>('lateral');

  const [appState, setAppState] = useState<AppState>('idle');
  const [modelState, setModelState] = useState('Model waiting');
  const [fps, setFps] = useState(0);
  const [error, setError] = useState('');
  const [probeIndex, setProbeIndex] = useState(0);
  const [probeBaseline, setProbeBaseline] = useState<AxisProbeSnapshot>();
  const [probeReading, setProbeReading] = useState<ReturnType<typeof readAxisProbe>>(null);
  const [selectedView, setSelectedView] = useState<Exclude<View, 'either'>>('lateral');
  const [debug, setDebug] = useState({
    calibrated: false, confidence: 0, usable: false, viewScore: 0,
    viewValid: false, phase: 'standing', reps: 0, cue: '',
    kneeFlexion: 0, torsoLean: 0, usableFraction: 0,
  });

  const stop = useCallback(() => {
    stopLoopRef.current?.();
    stopLoopRef.current = null;
    workerRef.current?.terminate();
    workerRef.current = null;
    stopCamera(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    fpsWindowRef.current = [];
    setFps(0);
    setModelState('Model waiting');
    probeBaselineRef.current = undefined;
    banksRef.current.rulesImage.reset();
    banksRef.current.rulesWorld.reset();
    banksRef.current.phaseWorld.reset();
    qualityRef.current.reset();
    calibratorRef.current.reset();
    calibrationRef.current = undefined;
    phaseRef.current.reset();
    rulesRef.current.reset();
    previousMetricsRef.current = undefined;
    previousTimestampRef.current = undefined;
    setProbeBaseline(undefined);
    setProbeReading(null);
    setAppState('idle');
  }, []);

  const begin = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    setError('');
    setAppState('starting');
    setModelState('Loading pose model');

    try {
      streamRef.current = await startCamera(video);
      // MediaPipe's Emscripten runtime is not reliable inside a bundled module
      // worker on mobile Safari. The classic worker loads the UMD bundle directly.
      const worker = new Worker('/poseWorker.js');
      workerRef.current = worker;

      worker.addEventListener('message', (event: MessageEvent<PoseWorkerMessage>) => {
        const message = event.data;
        if (message.type === 'status') {
          setModelState(
            message.state === 'ready'
              ? `Model ready · ${message.delegate}`
              : 'Loading pose model',
          );
          return;
        }
        if (message.type === 'error') {
          stop();
          setError(message.message);
          setAppState('error');
          return;
        }

        const confidence = gateLandmarks(
          message.landmarks,
          message.worldLandmarks,
          squat.requiredLandmarks,
        );
        qualityRef.current.add(confidence.usable);
        const image = banksRef.current.rulesImage.filter(message.landmarks, message.timestamp);
        const world = banksRef.current.rulesWorld.filter(message.worldLandmarks, message.timestamp);
        const phaseWorld = banksRef.current.phaseWorld.filter(
          message.worldLandmarks,
          message.timestamp,
        );
        drawSkeletonComparison(canvas, video, message.landmarks, image);

        if (confidence.usable && world.length === 33 && phaseWorld.length === 33) {
          const scale = calibrationRef.current?.scale ?? computeBodyScale(world);
          const dt = previousTimestampRef.current === undefined
            ? undefined
            : (message.timestamp - previousTimestampRef.current) / 1000;
          const metrics = computeMetrics(squat.metrics, {
            world,
            scale,
            baseline: calibrationRef.current?.metrics,
            previous: previousMetricsRef.current,
            dtSeconds: dt,
          });
          const phaseMetrics = computeMetrics(squat.metrics, {
            world: phaseWorld,
            scale,
            baseline: calibrationRef.current?.metrics,
            previous: previousMetricsRef.current,
            dtSeconds: dt,
          });
          const view = validateView(image, selectedViewRef.current);

          if (!calibrationRef.current && view.valid) {
            calibrationRef.current = calibratorRef.current.add(
              { timestamp: message.timestamp, metrics, scale },
              confidence.usable,
            ) ?? undefined;
          }

          const phase = calibrationRef.current
            ? phaseRef.current.update(
              phaseMetrics.kneeFlexion,
              phaseMetrics.descentVelocity,
              message.timestamp,
            )
            : { phase: 'standing' as const, repCount: 0, repCompleted: false };
          const triggers = calibrationRef.current
            ? rulesRef.current.evaluate(
              squat.rules,
              metrics,
              calibrationRef.current.metrics,
              phase.phase,
              selectedViewRef.current,
              confidence.usable && view.valid,
            )
            : [];

          previousMetricsRef.current = phaseMetrics;
          previousTimestampRef.current = message.timestamp;
          setDebug({
            calibrated: Boolean(calibrationRef.current),
            confidence: confidence.minimum,
            usable: confidence.usable,
            viewScore: view.score,
            viewValid: view.valid,
            phase: phase.phase,
            reps: phase.repCount,
            cue: triggers[0]?.rule.cue ?? view.instruction ?? '',
            kneeFlexion: metrics.kneeFlexion,
            torsoLean: metrics.torsoLean,
            usableFraction: qualityRef.current.usableFraction,
          });
        }
        setProbeReading(
          readAxisProbe(
            probeIndexRef.current,
            message.landmarks,
            message.worldLandmarks,
            probeBaselineRef.current,
          ),
        );
        const now = performance.now();
        fpsWindowRef.current.push(now);
        fpsWindowRef.current = fpsWindowRef.current.filter(
          (sample) => now - sample <= 1000,
        );
        setFps(fpsWindowRef.current.length);
      });

      stopLoopRef.current = startFrameLoop({ video, worker });
      setAppState('running');
    } catch (caught) {
      stop();
      setError(
        caught instanceof CameraError
          ? caught.message
          : 'Unable to start movement tracking.',
      );
      setAppState('error');
    }
  }, [stop]);

  useEffect(() => stop, [stop]);

  return (
    <main className="app-shell">
      <header>
        <span className="eyebrow">AEVIV MOVEMENT LAB</span>
        <h1>Live pose foundation</h1>
        <p>Step into frame to verify camera, on-device pose tracking, and throughput.</p>
      </header>

      <section className="camera-card" aria-label="Live camera">
        <div className="camera-stage">
          <video ref={videoRef} playsInline muted />
          <canvas ref={canvasRef} />
          {appState !== 'running' && (
            <div className="camera-placeholder">
              <div className="camera-icon" aria-hidden="true">◇</div>
              <span>Camera is off</span>
            </div>
          )}
          <div className="status-strip">
            <span className={`status-dot ${appState}`} />
            <span>{modelState}</span>
            <strong>{fps} FPS</strong>
          </div>
        </div>

        {error && <p className="error-message" role="alert">{error}</p>}

        <div className="controls">
          {appState === 'running' ? (
            <button className="secondary" onClick={stop}>Stop camera</button>
          ) : (
            <button onClick={begin} disabled={appState === 'starting'}>
              {appState === 'starting' ? 'Starting…' : 'Start camera'}
            </button>
          )}
        </div>
      </section>

      {DEBUG_ENABLED && <section className="axis-harness" aria-label="Axis convention scratch harness">
        <div className="axis-heading">
          <div>
            <span className="eyebrow">STEP 2 · SCRATCH HARNESS</span>
            <h2>Axis convention probe</h2>
          </div>
          <select
            value={probeIndex}
            onChange={(event) => {
              const nextIndex = Number(event.target.value);
              probeIndexRef.current = nextIndex;
              setProbeIndex(nextIndex);
              probeBaselineRef.current = undefined;
              setProbeBaseline(undefined);
            }}
            aria-label="Probe landmark"
          >
            {AXIS_PROBE_LANDMARKS.map((landmark) => (
              <option key={landmark.index} value={landmark.index}>
                {landmark.index} · {landmark.label}
              </option>
            ))}
          </select>
        </div>

        <ol className="probe-steps">
          <li>Stand still, then capture the reference.</li>
          <li>Move the selected landmark right, down, and toward the camera.</li>
          <li>Record whether each Δx, Δy, and Δz becomes positive or negative.</li>
        </ol>

        <button
          className="secondary"
          disabled={!probeReading}
          onClick={() => {
            if (!probeReading) return;
            const nextBaseline = {
              image: { ...probeReading.image },
              world: { ...probeReading.world },
            };
            probeBaselineRef.current = nextBaseline;
            setProbeBaseline(nextBaseline);
          }}
        >
          {probeBaseline ? 'Reset reference here' : 'Capture reference'}
        </button>

        <div className="axis-grid">
          <AxisTable
            title="Image landmarks · normalized"
            reading={probeReading?.image}
            delta={probeReading?.imageDelta}
          />
          <AxisTable
            title="World landmarks · metres"
            reading={probeReading?.world}
            delta={probeReading?.worldDelta}
          />
        </div>
        <p className="mirror-warning">
          Preview is mirrored. Judge physical movement from the numbers, not screen direction.
        </p>
      </section>}

      {DEBUG_ENABLED && <section className="debug-panel" aria-label="Movement engine debug panel">
        <div className="axis-heading">
          <div>
            <span className="eyebrow">STEPS 3–9 · DEBUG</span>
            <h2>Filtered movement engine</h2>
          </div>
          <select
            value={selectedView}
            onChange={(event) => {
              const view = event.target.value as Exclude<View, 'either'>;
              selectedViewRef.current = view;
              setSelectedView(view);
              calibratorRef.current.reset();
              calibrationRef.current = undefined;
              phaseRef.current.reset();
              rulesRef.current.reset();
            }}
            aria-label="Assessment camera view"
          >
            <option value="lateral">Lateral pass</option>
            <option value="anterior">Anterior pass</option>
          </select>
        </div>
        <div className="metric-grid">
          <DebugMetric label="Calibration" value={debug.calibrated ? 'ready' : 'hold still'} />
          <DebugMetric label="Confidence" value={debug.confidence.toFixed(2)} />
          <DebugMetric label="View score" value={`${debug.viewScore.toFixed(2)} · ${debug.viewValid ? 'valid' : 'invalid'}`} />
          <DebugMetric label="Usable frames" value={`${Math.round(debug.usableFraction * 100)}%`} />
          <DebugMetric label="Phase" value={debug.phase} />
          <DebugMetric label="Reps" value={String(debug.reps)} />
          <DebugMetric label="Knee flexion" value={debug.kneeFlexion.toFixed(1)} />
          <DebugMetric label="Torso lean" value={debug.torsoLean.toFixed(1)} />
        </div>
        <p className={`debug-cue ${debug.cue ? 'active' : ''}`}>
          {debug.cue || (debug.usable ? 'No active fault' : 'Step back — required landmarks are not visible.')}
        </p>
        <p className="mirror-warning">Gold = raw landmarks · green = filtered landmarks.</p>
      </section>}

      <p className="privacy-note">Video stays on this device. No frames are uploaded.</p>
    </main>
  );
}

function DebugMetric({ label, value }: { label: string; value: string }) {
  return <div className="debug-metric"><span>{label}</span><strong>{value}</strong></div>;
}

function AxisTable({
  title,
  reading,
  delta,
}: {
  title: string;
  reading?: { x: number; y: number; z: number };
  delta?: { x: number; y: number; z: number };
}) {
  return (
    <div className="axis-table">
      <h3>{title}</h3>
      <table>
        <thead>
          <tr>
            <th>Axis</th>
            <th>Live</th>
            <th>Δ reference</th>
          </tr>
        </thead>
        <tbody>
          {(['x', 'y', 'z'] as const).map((axis) => (
            <tr key={axis}>
              <th>{axis}</th>
              <td>{formatAxisValue(reading?.[axis])}</td>
              <td className={delta?.[axis] && delta[axis] > 0 ? 'positive' : 'negative'}>
                {formatAxisValue(delta?.[axis])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
