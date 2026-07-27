type FrameLoopOptions = {
  video: HTMLVideoElement;
  worker: Worker;
};

export function startFrameLoop({ video, worker }: FrameLoopOptions): () => void {
  let stopped = false;
  let busy = false;
  let lastVideoTime = -1;
  let animationFrame = 0;

  const releaseWorker = (event: MessageEvent) => {
    const message = event.data as { type?: string };
    if (message.type === 'pose' || message.type === 'error') busy = false;
  };
  worker.addEventListener('message', releaseWorker);

  const tick = async () => {
    if (stopped) return;
    const hasNewFrame =
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.currentTime !== lastVideoTime;

    if (hasNewFrame && !busy && !document.hidden) {
      lastVideoTime = video.currentTime;
      busy = true;
      try {
        const bitmap = await createImageBitmap(video);
        worker.postMessage(
          { type: 'frame', bitmap, timestamp: performance.now() },
          [bitmap],
        );
      } catch {
        busy = false;
      }
    }
    animationFrame = requestAnimationFrame(tick);
  };

  animationFrame = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(animationFrame);
    worker.removeEventListener('message', releaseWorker);
  };
}
