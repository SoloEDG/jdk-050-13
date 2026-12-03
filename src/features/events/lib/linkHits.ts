import { distance } from '../../../shared/geometry';
import type { Hit } from '../../../shared/types';

interface Path { points: Hit[] }

export function linkHits(hits: Hit[]): Hit[][] {
  const tracks: Path[] = [];
  let active: Path[] = [];
  let i = 0;
  while (i < hits.length) {
    const time = hits[i].time;
    const frame: Hit[] = [];
    while (i < hits.length && hits[i].time === time) frame.push(hits[i++]);
    active = active.filter(path => time - path.points[path.points.length - 1].time <= .245);
    const matches = active.flatMap(path => {
      const last = path.points[path.points.length - 1];
      const earlier = path.points[path.points.length - 2];
      const dt = time - last.time;
      const fraction = earlier ? dt / (last.time - earlier.time) : 0;
      const guess = earlier ? { x: last.x + (last.x - earlier.x) * fraction, y: last.y + (last.y - earlier.y) * fraction } : last;
      const limit = earlier ? 15 + 49 * dt : 5 + 230 * dt;
      return frame.map(hit => ({ path, hit, cost: distance(guess, hit) })).filter(candidate => candidate.cost <= limit);
    }).sort((a, b) => a.cost - b.cost);
    const takenPaths = new Set<Path>();
    const takenHits = new Set<Hit>();
    for (const { path, hit } of matches) {
      if (takenPaths.has(path) || takenHits.has(hit)) continue;
      path.points.push(hit);
      takenPaths.add(path);
      takenHits.add(hit);
    }
    for (const hit of frame) {
      if (takenHits.has(hit)) continue;
      const path = { points: [hit] };
      active.push(path);
      tracks.push(path);
    }
  }
  return tracks.filter(path => path.points.length >= 5).map(path => path.points);
}
