/// <reference lib="webworker" />

import {
  FilesetResolver,
  PoseLandmarker,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';

declare const self: DedicatedWorkerGlobalScope;

const WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarker: PoseLandmarker | null = null;
let initialization: Promise<void> | null = null;
let lastTimestamp = -1;

async function createLandmarker(delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT, true);
  return PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

async function initialize(): Promise<void> {
  self.postMessage({ type: 'status', state: 'loading' });
  try {
    landmarker = await createLandmarker('GPU');
    self.postMessage({ type: 'status', state: 'ready', delegate: 'GPU' });
  } catch {
    landmarker = await createLandmarker('CPU');
    self.postMessage({ type: 'status', state: 'ready', delegate: 'CPU' });
  }
}

function ensureInitialized(): Promise<void> {
  initialization ??= initialize();
  return initialization;
}

function postResult(result: PoseLandmarkerResult, timestamp: number): void {
  self.postMessage({
    type: 'pose',
    timestamp,
    landmarks: result.landmarks[0] ?? [],
    worldLandmarks: result.worldLandmarks[0] ?? [],
  });
}

self.addEventListener('message', async (event) => {
  const message = event.data as {
    type: 'frame';
    bitmap: ImageBitmap;
    timestamp: number;
  };
  if (message.type !== 'frame') return;

  try {
    await ensureInitialized();
    if (!landmarker) throw new Error('Pose model did not initialize.');
    const timestamp = Math.max(message.timestamp, lastTimestamp + 0.001);
    lastTimestamp = timestamp;
    postResult(landmarker.detectForVideo(message.bitmap, timestamp), timestamp);
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Pose inference failed.',
    });
  } finally {
    message.bitmap.close();
  }
});

void ensureInitialized();
export {};
