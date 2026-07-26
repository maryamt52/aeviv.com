import {
  FilesetResolver,
  PoseLandmarker,
  DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304";

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const startButton = document.getElementById("startButton");

const leftKneeEl = document.getElementById("leftKnee");
const rightKneeEl = document.getElementById("rightKnee");
const leftHipEl = document.getElementById("leftHip");
const rightHipEl = document.getElementById("rightHip");
const torsoTiltEl = document.getElementById("torsoTilt");

let poseLandmarker;
let drawingUtils;
let lastVideoTime = -1;
let smoothedLandmarks = null;

const LANDMARK_ALPHA = 0.35;
const VISIBILITY_THRESHOLD = 0.6;

async function initialisePose() {
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
    );

    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.65,
      minPosePresenceConfidence: 0.65,
      minTrackingConfidence: 0.65
    });

    drawingUtils = new DrawingUtils(ctx);
    status.textContent = "MediaPipe ready.";
    startButton.disabled = false;
  } catch (error) {
    console.error(error);
    status.textContent = "MediaPipe failed to load.";
  }
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    status.textContent = "Camera active. Stand fully inside the frame.";
    startButton.disabled = true;
    requestAnimationFrame(predict);
  } catch (error) {
    console.error(error);
    status.textContent = "Camera permission was denied or unavailable.";
  }
}

function calculateAngle(a, b, c) {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);

  if (!magAB || !magCB) return null;

  const cosine = Math.min(1, Math.max(-1, dot / (magAB * magCB)));
  return Math.acos(cosine) * (180 / Math.PI);
}

function midpoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: ((a.z ?? 0) + (b.z ?? 0)) / 2
  };
}

function calculateTorsoTilt(shoulderMid, hipMid) {
  const dx = shoulderMid.x - hipMid.x;
  const dy = hipMid.y - shoulderMid.y;
  return Math.abs(Math.atan2(dx, dy) * (180 / Math.PI));
}

function smoothPose(rawLandmarks) {
  if (!smoothedLandmarks) {
    smoothedLandmarks = rawLandmarks.map((point) => ({ ...point }));
    return smoothedLandmarks;
  }

  smoothedLandmarks = rawLandmarks.map((point, index) => {
    const previous = smoothedLandmarks[index] ?? point;
    return {
      ...point,
      x: LANDMARK_ALPHA * point.x + (1 - LANDMARK_ALPHA) * previous.x,
      y: LANDMARK_ALPHA * point.y + (1 - LANDMARK_ALPHA) * previous.y,
      z: LANDMARK_ALPHA * (point.z ?? 0) + (1 - LANDMARK_ALPHA) * (previous.z ?? 0),
      visibility: point.visibility
    };
  });

  return smoothedLandmarks;
}

function formatAngle(value) {
  return value == null ? "—" : `${Math.round(value)}°`;
}

function hasVisibility(points, threshold = VISIBILITY_THRESHOLD) {
  return points.every((point) => (point.visibility ?? 0) >= threshold);
}

function clearMetrics() {
  leftKneeEl.textContent = "—";
  rightKneeEl.textContent = "—";
  leftHipEl.textContent = "—";
  rightHipEl.textContent = "—";
  torsoTiltEl.textContent = "—";
}

function updateAngles(landmarks) {
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const leftHip = landmarks[23];
  const rightHip = landmarks[24];
  const leftKnee = landmarks[25];
  const rightKnee = landmarks[26];
  const leftAnkle = landmarks[27];
  const rightAnkle = landmarks[28];

  const required = [
    leftShoulder,
    rightShoulder,
    leftHip,
    rightHip,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle
  ];

  if (!hasVisibility(required)) {
    clearMetrics();
    status.textContent = "Low confidence: show your full body and keep joints visible.";
    return;
  }

  const leftKneeAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
  const rightKneeAngle = calculateAngle(rightHip, rightKnee, rightAnkle);
  const leftHipAngle = calculateAngle(leftShoulder, leftHip, leftKnee);
  const rightHipAngle = calculateAngle(rightShoulder, rightHip, rightKnee);
  const torsoTilt = calculateTorsoTilt(
    midpoint(leftShoulder, rightShoulder),
    midpoint(leftHip, rightHip)
  );

  leftKneeEl.textContent = formatAngle(leftKneeAngle);
  rightKneeEl.textContent = formatAngle(rightKneeAngle);
  leftHipEl.textContent = formatAngle(leftHipAngle);
  rightHipEl.textContent = formatAngle(rightHipAngle);
  torsoTiltEl.textContent = formatAngle(torsoTilt);
  status.textContent = "Tracking stable. Smoothing and confidence gating active.";
}

function predict() {
  if (!poseLandmarker || video.readyState < 2) {
    requestAnimationFrame(predict);
    return;
  }

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const result = poseLandmarker.detectForVideo(video, performance.now());

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(-1, 1);
    ctx.translate(-canvas.width, 0);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    const rawLandmarks = result.landmarks?.[0];

    if (rawLandmarks) {
      const stableLandmarks = smoothPose(rawLandmarks);
      const mirrored = stableLandmarks.map((point) => ({ ...point, x: 1 - point.x }));

      drawingUtils.drawConnectors(mirrored, PoseLandmarker.POSE_CONNECTIONS, {
        lineWidth: 4
      });
      drawingUtils.drawLandmarks(mirrored, {
        radius: 3
      });

      updateAngles(stableLandmarks);
    } else {
      clearMetrics();
      status.textContent = "No body detected.";
    }
  }

  requestAnimationFrame(predict);
}

startButton.addEventListener("click", startCamera);
initialisePose();
