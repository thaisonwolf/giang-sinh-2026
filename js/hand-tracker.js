// ============================================================================
// NHẬN DIỆN CỬ CHỈ BÀN TAY QUA WEBCAM (MEDIAPIPE HANDS + TỰ KHÔI PHỤC CAMERA)
// ============================================================================

let sharedStream = null;
let cameraAttempted = false;
let lastCameraError = "";

function isStreamLive(stream) {
  return Boolean(
    stream &&
      stream.active &&
      typeof stream.getVideoTracks === "function" &&
      stream.getVideoTracks().some((t) => t.readyState === "live")
  );
}

export function getLastCameraError() {
  return lastCameraError;
}

export async function preRequestCamera(forceRetry = false) {
  if (isStreamLive(sharedStream)) {
    lastCameraError = "";
    return sharedStream;
  }
  sharedStream = null;

  if (cameraAttempted && !forceRetry) return null;
  cameraAttempted = true;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    lastCameraError = "unsupported";
    return null;
  }

  try {
    sharedStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    lastCameraError = "";
    return sharedStream;
  } catch (err) {
    const name = err && err.name ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      lastCameraError = "denied";
    } else if (name === "NotReadableError" || name === "AbortError") {
      lastCameraError = "busy";
    } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      lastCameraError = "not_found";
    } else {
      lastCameraError = "error";
    }
    return null;
  }
}

export function getSharedCameraStream() {
  if (!isStreamLive(sharedStream)) {
    sharedStream = null;
    return null;
  }
  return sharedStream;
}

const FINGER_TIPS = [8, 12, 16, 20];
const FINGER_PIPS = [6, 10, 14, 18];
const FINGER_MCPS = [5, 9, 13, 17];
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function classifyGesture(lm) {
  const wrist = lm[0];
  const midMcp = lm[9];
  const palmSize = Math.max(0.05, dist2D(wrist, midMcp));
  const palmCenter = {
    x: (wrist.x + midMcp.x) * 0.5,
    y: (wrist.y + midMcp.y) * 0.5,
  };

  const extended = FINGER_TIPS.map((tipIdx, i) => {
    const pipIdx = FINGER_PIPS[i];
    const mcpIdx = FINGER_MCPS[i];
    const dTip = dist2D(lm[tipIdx], wrist);
    const dPip = dist2D(lm[pipIdx], wrist);
    const dMcp = dist2D(lm[mcpIdx], wrist);
    return dTip > dPip * 1.18 && dTip > dMcp * 1.24;
  });

  const curled = FINGER_TIPS.map((tipIdx, i) => {
    const pipIdx = FINGER_PIPS[i];
    return (
      dist2D(lm[tipIdx], wrist) < dist2D(lm[pipIdx], wrist) * 1.16 ||
      dist2D(lm[tipIdx], palmCenter) < palmSize * 0.85
    );
  });

  const [indexUp, middleUp, ringUp, pinkyUp] = extended;
  const extendedCount = extended.filter(Boolean).length;
  const curledCount = curled.filter(Boolean).length;
  const pinchDist = dist2D(lm[4], lm[8]);

  // 1. ✊ Nắm tay: tất cả ngón gập (hoặc >=3 ngón gập và ngón trỏ + giữa không duỗi)
  if (extendedCount === 0 || (curledCount >= 3 && !indexUp && !middleUp)) {
    return "fist";
  }

  // 2. 👌 Chụm ngón cái + ngón trỏ (Pinch / OK): phải có ít nhất 1 trong 3 ngón còn lại đang mở
  if (pinchDist < palmSize * 0.38 && (middleUp || ringUp || pinkyUp)) {
    return "pinch";
  }

  // 3. ✌️ Giơ 2 ngón (V / Peace)
  if (indexUp && middleUp && !ringUp && !pinkyUp && pinchDist > palmSize * 0.32) {
    return "peace";
  }

  // 4. 🖐️ Xòe tay
  if (extendedCount >= 3) {
    return "open";
  }

  return null;
}

export class HandTracker {
  constructor({ videoEl, canvasEl, onGesture, onMove }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext("2d") : null;
    this.onGesture = onGesture;
    this.onMove = onMove;
    this.handLandmarker = null;
    this.running = false;
    this.rafId = 0;
    this.lastVideoTime = -1;
    this.lastDetectMs = -1;
    this.smoothPos = { x: 0.5, y: 0.5 };
    this.pendingGesture = null;
    this.pendingFrames = 0;
    this.activeGesture = "open";
  }

  syncMode(mode) {
    this.activeGesture = mode;
    this.pendingGesture = null;
    this.pendingFrames = 0;
  }

  async start(stream) {
    if (!isStreamLive(stream) || !this.videoEl) return false;
    try {
      this.videoEl.srcObject = stream;
      await this.videoEl.play().catch(() => {});

      const vision = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs"
      );
      const fileset = await vision.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
      );

      const modelPath =
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
      const baseOpts = {
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      };

      try {
        this.handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          ...baseOpts,
          baseOptions: { modelAssetPath: modelPath, delegate: "GPU" },
        });
      } catch (gpuErr) {
        console.warn("MediaPipe GPU delegate unavailable, falling back to CPU:", gpuErr);
        this.handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          ...baseOpts,
          baseOptions: { modelAssetPath: modelPath, delegate: "CPU" },
        });
      }

      this.running = true;
      this.lastVideoTime = -1;
      this.lastDetectMs = -1;
      this.loop();
      return true;
    } catch (err) {
      console.warn("HandTracker.start failed:", err);
      lastCameraError = "mediapipe";
      return false;
    }
  }

  drawLandmarks(lm) {
    if (!this.ctx || !this.canvasEl) return;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    this.ctx.clearRect(0, 0, w, h);
    if (!lm) return;

    this.ctx.strokeStyle = "rgba(255, 170, 208, 0.85)";
    this.ctx.lineWidth = 1.8;
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = lm[a];
      const pb = lm[b];
      this.ctx.beginPath();
      this.ctx.moveTo(pa.x * w, pa.y * h);
      this.ctx.lineTo(pb.x * w, pb.y * h);
      this.ctx.stroke();
    }

    this.ctx.fillStyle = "#ffe49e";
    for (let i = 0; i < lm.length; i++) {
      const p = lm[i];
      this.ctx.beginPath();
      this.ctx.arc(p.x * w, p.y * h, i === 4 || i === 8 ? 3.8 : 2.2, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this.loop());

    if (
      !this.handLandmarker ||
      !this.videoEl ||
      this.videoEl.readyState < 2 ||
      this.videoEl.videoWidth <= 0 ||
      this.videoEl.videoHeight <= 0 ||
      this.videoEl.currentTime === this.lastVideoTime
    ) {
      return;
    }
    this.lastVideoTime = this.videoEl.currentTime;

    const ts = Math.max(this.lastDetectMs + 1, performance.now());
    this.lastDetectMs = ts;

    let result;
    try {
      result = this.handLandmarker.detectForVideo(this.videoEl, ts);
    } catch {
      return;
    }

    const lm = result?.landmarks?.[0] || null;
    this.drawLandmarks(lm);

    if (!lm) return;

    // Làm mượt vị trí tay (lật X theo gương selfie)
    const rawX = 1 - lm[9].x;
    const rawY = lm[9].y;
    this.smoothPos.x += (rawX - this.smoothPos.x) * 0.32;
    this.smoothPos.y += (rawY - this.smoothPos.y) * 0.32;
    if (this.onMove) {
      this.onMove(this.smoothPos.x, this.smoothPos.y);
    }

    const detected = classifyGesture(lm);
    if (!detected) return;

    if (detected === this.pendingGesture) {
      this.pendingFrames += 1;
    } else {
      this.pendingGesture = detected;
      this.pendingFrames = 1;
    }

    if (this.pendingFrames >= 3 && detected !== this.activeGesture) {
      this.activeGesture = detected;
      if (this.onGesture) this.onGesture(detected);
    }
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    if (this.handLandmarker && typeof this.handLandmarker.close === "function") {
      try {
        this.handLandmarker.close();
      } catch {
        // ignore
      }
    }
    this.handLandmarker = null;
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (this.ctx && this.canvasEl) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
  }
}
