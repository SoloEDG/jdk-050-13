import { distance } from '../../../shared/geometry';
import type { Charge, Detection, Point } from '../../../shared/types';

export interface Filter { charge: Charge | 'all'; minimum: number; overlaps: boolean }
export const initialFilter: Filter = { charge: 'all', minimum: .3, overlaps: false };
export const chargeLabels: Record<Charge, string> = { negative: '负电荷', positive: '正电荷', unclear: '待确认' };

export function filterEvents(events: Detection[], filter: Filter): Detection[] {
  return events.filter(event => (filter.charge === 'all' || event.charge === filter.charge) &&
    event.confidence >= filter.minimum && (!filter.overlaps || event.merged > 0));
}

export function nearestEvent(events: Detection[], point: Point): string {
  let best = 24;
  let id = '';
  for (const event of events) for (const hit of event.points) {
    const score = distance(hit, point);
    if (score < best) { best = score; id = event.id; }
  }
  return id;
}
