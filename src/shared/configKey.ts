import type { Experiment } from './types';

export function experimentKey({ source, field, detector }: Experiment): string {
  return [
    source.mode, source.count, source.energy, source.spread, source.seed,
    field.layout, field.strength, field.split,
    detector.threshold, detector.resolution, detector.exposure,
  ].join('/');
}
