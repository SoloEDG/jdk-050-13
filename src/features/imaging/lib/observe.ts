import { seeded } from '../../../shared/geometry';
import type { DetectorConfig, Hit, Trajectory } from '../../../shared/types';

interface Bin { x: number; y: number; time: number; signal: number; count: number }

export function observe(trajectories: Trajectory[], detector: DetectorConfig, seed: number): Hit[] {
  const bins = new Map<string, Bin>();
  const random = seeded(seed ^ 0x62c004);
  const pitch = detector.resolution;
  for (const trail of trajectories) {
    for (let i = 0; i < trail.points.length; i += 3) {
      const point = trail.points[i];
      const signal = point.signal * (0.77 + 0.27 * random());
      const x = point.x + (random() - 0.5) * pitch * 0.55;
      const y = point.y + (random() - 0.5) * pitch * 0.55;
      if (signal < detector.threshold) continue;
      const frame = Math.round(point.time * 16);
      const key = [frame, Math.floor(x / pitch), Math.floor(y / pitch)].join('/');
      const bin = bins.get(key) ?? { x: 0, y: 0, time: frame / 16, signal: 0, count: 0 };
      bin.x += x * signal;
      bin.y += y * signal;
      bin.signal += signal;
      bin.count++;
      bins.set(key, bin);
    }
  }
  return Array.from(bins, ([key, value]) => ({
    key, x: value.x / value.signal, y: value.y / value.signal, time: value.time,
    signal: Math.min(1, value.signal), merged: value.count,
  })).sort((a, b) => a.time - b.time || a.key.localeCompare(b.key));
}
