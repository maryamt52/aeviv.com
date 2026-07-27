import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type PoseWorkerMessage =
  | {
      type: 'pose';
      timestamp: number;
      landmarks: NormalizedLandmark[];
      worldLandmarks: NormalizedLandmark[];
    }
  | {
      type: 'status';
      state: 'loading' | 'ready';
      delegate?: 'GPU' | 'CPU';
    }
  | {
      type: 'error';
      message: string;
    };
