export class CameraError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'permission-denied'
      | 'not-found'
      | 'in-use'
      | 'unsupported'
      | 'unknown',
  ) {
    super(message);
  }
}

export async function startCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('This browser does not support camera access.', 'unsupported');
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, max: 30 },
      },
    });

    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new CameraError('Camera permission was denied.', 'permission-denied');
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new CameraError('No usable camera was found.', 'not-found');
    }
    if (name === 'NotReadableError' || name === 'AbortError') {
      throw new CameraError('The camera is already in use by another app.', 'in-use');
    }
    throw new CameraError('The camera could not be started.', 'unknown');
  }
}

export function stopCamera(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}
