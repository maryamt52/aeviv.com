import {
  DrawingUtils,
  PoseLandmarker,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';

export function drawUnfilteredSkeleton(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  landmarks: NormalizedLandmark[],
): void {
  const width = video.videoWidth || 640;
  const height = video.videoHeight || 480;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, width, height);
  if (landmarks.length === 0) return;

  const drawing = new DrawingUtils(context);
  drawing.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, {
    color: '#d6b86d',
    lineWidth: 3,
  });
  drawing.drawLandmarks(landmarks, {
    color: '#f8f2df',
    fillColor: '#0b6f76',
    lineWidth: 1,
    radius: 3,
  });
}

export function drawSkeletonComparison(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  raw: NormalizedLandmark[],
  filtered: NormalizedLandmark[],
): void {
  drawUnfilteredSkeleton(canvas, video, raw);
  if (filtered.length === 0) return;
  const context = canvas.getContext('2d');
  if (!context) return;
  const drawing = new DrawingUtils(context);
  drawing.drawConnectors(filtered, PoseLandmarker.POSE_CONNECTIONS, {
    color: '#55c7a5',
    lineWidth: 4,
  });
  drawing.drawLandmarks(filtered, {
    color: '#f8f2df',
    fillColor: '#55c7a5',
    lineWidth: 1,
    radius: 2,
  });
}
