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

let poseLandmarker;
let drawingUtils;
let lastVideoTime = -1;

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
      minPoseDetectionConfidence: 0.6,
      minPosePresenceConfidence: 0.6,
      minTrackingConfidence: 0.6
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

    for (const landmarks of result.landmarks ?? []) {
      const mirrored = landmarks.map((point) => ({ ...point, x: 1 - point.x }));
      drawingUtils.drawConnectors(mirrored, PoseLandmarker.POSE_CONNECTIONS, {
        lineWidth: 4
      });
      drawingUtils.drawLandmarks(mirrored, {
        radius: 3
      });
    }
  }

  requestAnimationFrame(predict);
}

startButton.addEventListener("click", startCamera);
initialisePose();
