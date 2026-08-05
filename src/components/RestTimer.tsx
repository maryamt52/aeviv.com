import { useEffect, useRef, useState } from 'react';

function formatSeconds(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function RestTimer({ defaultSeconds }: { defaultSeconds: number }) {
  const [remaining, setRemaining] = useState(defaultSeconds);
  const [running, setRunning] = useState(false);
  const audioAlertedRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    if (remaining <= 0) {
      if (!audioAlertedRef.current) {
        audioAlertedRef.current = true;
        setRunning(false);
      }
      return;
    }
    const id = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [running, remaining]);

  function start() {
    audioAlertedRef.current = false;
    setRemaining(defaultSeconds);
    setRunning(true);
  }

  function reset() {
    setRunning(false);
    setRemaining(defaultSeconds);
    audioAlertedRef.current = false;
  }

  const done = !running && audioAlertedRef.current;

  return (
    <div className={`rest-timer${done ? ' rest-timer-done' : ''}`} aria-live="polite">
      <span>Rest</span>
      <strong>{formatSeconds(Math.max(0, remaining))}</strong>
      <div className="rest-timer-controls">
        <button type="button" className="secondary" onClick={start}>
          {running ? 'Restart' : 'Start rest'}
        </button>
        <button type="button" className="secondary" onClick={reset}>
          Reset
        </button>
      </div>
      {done && <p className="rest-timer-message">Rest complete — next set.</p>}
    </div>
  );
}
