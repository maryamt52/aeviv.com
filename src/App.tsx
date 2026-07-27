import { useCallback, useEffect, useRef, useState } from 'react';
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

  const [appState, setAppState] = useState<AppState>('idle');
  const [modelState, setModelState] = useState('Model waiting');
  const [fps, setFps] = useState(0);
  const [error, setError] = useState('');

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

      <p className="privacy-note">Video stays on this device. No frames are uploaded.</p>
    </main>
  );
}
