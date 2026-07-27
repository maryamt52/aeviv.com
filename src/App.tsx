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
import { drawUnfilteredSkeleton } from './movement/ui/drawSkeleton';

type AppState = 'idle' | 'starting' | 'running' | 'error';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const stopLoopRef = useRef<(() => void) | null>(null);
  const fpsWindowRef = useRef<number[]>([]);
  const probeIndexRef = useRef(0);
  const probeBaselineRef = useRef<AxisProbeSnapshot | undefined>(undefined);

  const [appState, setAppState] = useState<AppState>('idle');
  const [modelState, setModelState] = useState('Model waiting');
  const [fps, setFps] = useState(0);
  const [error, setError] = useState('');
  const [probeIndex, setProbeIndex] = useState(0);
  const [probeBaseline, setProbeBaseline] = useState<AxisProbeSnapshot>();
  const [probeReading, setProbeReading] = useState<ReturnType<typeof readAxisProbe>>(null);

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
      const worker = new Worker(
        new URL('./movement/runtime/poseWorker.ts', import.meta.url),
        { type: 'module' },
      );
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
          setError(message.message);
          setAppState('error');
          return;
        }

        drawUnfilteredSkeleton(canvas, video, message.landmarks);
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

      <section className="axis-harness" aria-label="Axis convention scratch harness">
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
      </section>

      <p className="privacy-note">Video stays on this device. No frames are uploaded.</p>
    </main>
  );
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
