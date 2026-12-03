import { clamp, distance, WIDTH } from '../../../shared/geometry';
import type { Charge, FieldConfig, Hit } from '../../../shared/types';

export function measure(points: Hit[], field: FieldConfig): { charge: Charge; radius: number | null; confidence: number; merged: number } {
  const turns: number[] = [];
  for (let i = 0; i + 4 < points.length; i += 2) {
    const a = points[i], b = points[i + 2], c = points[i + 4];
    const denom = distance(a, b) * distance(b, c) * distance(a, c);
    if (denom < 100) continue;
    const curvature = 2 * ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / denom;
    const split = field.split * WIDTH;
    const fieldSign = field.layout === 'split' && b.x >= split ? -1 : 1;
    if (field.layout === 'split' && [a, c].some(point => (point.x >= split) !== (b.x >= split))) continue;
    turns.push(curvature * fieldSign);
  }
  const ordered = [...turns].sort((a, b) => a - b);
  const curvature = ordered.length ? ordered[Math.floor(ordered.length / 2)] : 0;
  const agreement = ordered.length ? ordered.filter(value => Math.sign(value) === Math.sign(curvature)).length / ordered.length : 0;
  const merged = points.filter(hit => hit.merged > 1).length;
  const usefulField = field.layout !== 'off' && Math.abs(field.strength) > .08;
  const measurable = usefulField && Math.abs(curvature) >= .0015 && agreement >= .62;
  const confidence = clamp((measurable ? 0.42 + .35 * agreement : .32) + Math.min(.2, points.length * .008) - merged / points.length * .32, .1, .99);
  const charge = !measurable ? 'unclear' : curvature * field.strength > 0 ? 'negative' : 'positive';
  return { charge, radius: Math.abs(curvature) >= .0015 ? 1 / Math.abs(curvature) : null, confidence, merged };
}
