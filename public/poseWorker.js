/* MediaPipe must run in a classic worker on mobile Safari.
 * The bundled ES-module worker can fail with "ModuleFactory not set".
 */
/* global importScripts, self */

// The package only publishes CommonJS and ESM entry points. Temporarily expose
// the CommonJS globals so the bundle can load in a classic worker.
var module = { exports: {} };
var exports = module.exports;
importScripts(
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.cjs',
);

const { FilesetResolver, PoseLandmarker } = module.exports;

// Critical: the non-module WASM loader checks for CommonJS globals. If these
// remain objects, it writes its factory into module.exports instead of exposing
// self.ModuleFactory, and MediaPipe fails with "ModuleFactory not set".
module = undefined;
exports = undefined;

const WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarker = null;
let initialization = null;
let lastTimestamp = -1;

async function createLandmarker(delegate) {
  const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

async function initialize() {
  self.postMessage({ type: 'status', state: 'loading' });
  try {
    landmarker = await createLandmarker('GPU');
    self.postMessage({ type: 'status', state: 'ready', delegate: 'GPU' });
  } catch (gpuError) {
    try {
      landmarker = await createLandmarker('CPU');
      self.postMessage({ type: 'status', state: 'ready', delegate: 'CPU' });
    } catch (cpuError) {
      throw new Error(
        cpuError instanceof Error
          ? cpuError.message
          : 'Pose model could not be loaded.',
      );
    }
  }
}

function ensureInitialized() {
  if (!initialization) initialization = initialize();
  return initialization;
}

function postResult(result, timestamp) {
  self.postMessage({
    type: 'pose',
    timestamp,
    landmarks: result.landmarks[0] || [],
    worldLandmarks: result.worldLandmarks[0] || [],
  });
}

self.addEventListener('message', async (event) => {
  const message = event.data;
  if (!message || message.type !== 'frame') return;

  try {
    await ensureInitialized();
    if (!landmarker) throw new Error('Pose model did not initialize.');
    const timestamp = Math.max(message.timestamp, lastTimestamp + 0.001);
    lastTimestamp = timestamp;
    postResult(
      landmarker.detectForVideo(message.bitmap, timestamp),
      timestamp,
    );
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Pose inference failed.',
    });
  } finally {
    message.bitmap.close();
  }
});

ensureInitialized().catch((error) => {
  self.postMessage({
    type: 'error',
    message: error instanceof Error ? error.message : 'Pose model failed to load.',
  });
});
