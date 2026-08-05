import { useEffect, useState } from 'react';

function formatElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Simple elapsed-time stopwatch, running from when this component mounts. */
export function WorkoutTimer() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="workout-timer" aria-label="Workout elapsed time">
      <span>Workout time</span>
      <strong>{formatElapsed(seconds)}</strong>
    </div>
  );
}
