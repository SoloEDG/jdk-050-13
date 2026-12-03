import { useEffect, useRef, useState } from 'react';
import { DURATION } from '../shared/geometry';

export function useClock() {
  const [time, setTime] = useState(4.6);
  const [running, setRunning] = useState(false);
  const current = useRef(time);
  function seek(next: number) {
    current.current = next;
    setTime(next);
  }
  function toggle() {
    if (!running && current.current >= DURATION) seek(0);
    setRunning(!running);
  }
  useEffect(() => {
    if (!running) return;
    let request = 0;
    let last = performance.now();
    let lastRender = last;
    const tick = (now: number) => {
      current.current = Math.min(DURATION, current.current + (now - last) / 1000);
      last = now;
      if (now - lastRender >= 45 || current.current >= DURATION) {
        setTime(current.current);
        lastRender = now;
      }
      if (current.current >= DURATION) setRunning(false);
      else request = requestAnimationFrame(tick);
    };
    const pauseHidden = () => { if (document.hidden) setRunning(false); };
    document.addEventListener('visibilitychange', pauseHidden);
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      document.removeEventListener('visibilitychange', pauseHidden);
    };
  }, [running]);
  return { time, running, seek, toggle, pause: () => setRunning(false) };
}
