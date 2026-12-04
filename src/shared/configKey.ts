import type { Experiment } from './types';

export function experimentKey({ source, field, detector }: Experiment): string {
  return [
    source.mode, source.count, source.energy, source.spread, source.seed,
    source.spectrum ? JSON.stringify(source.spectrum) : 'single',
    field.layout, field.strength, field.split,
    detector.threshold, detector.resolution, detector.exposure,
  ].join('/');
}
