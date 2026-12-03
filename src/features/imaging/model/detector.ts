import type { DetectorConfig, Hit } from '../../../shared/types';

export const initialDetector: DetectorConfig = { threshold: 0.34, resolution: 8, exposure: 4.3 };

export function visibleHits(hits: Hit[], time: number, detector: DetectorConfig): Hit[] {
  const first = Math.max(0, time - detector.exposure);
  return hits.filter(hit => hit.time >= first - 0.001 && hit.time <= time + 0.001);
}
