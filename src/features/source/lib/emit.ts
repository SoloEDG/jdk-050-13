import { seeded } from '../../../shared/geometry';
import type { Particle, SourceConfig, Species } from '../../../shared/types';
import { ENERGY_BINS } from '../model/species';
import { batchSeed, planSource } from './schedule';

const mix: Species[] = ['electron', 'positron', 'alpha', 'electron', 'positron'];

export function emitParticles(source: SourceConfig): Particle[] {
  if (!source.spectrum) {
    const random = seeded(source.seed);
    return Array.from({ length: source.count }, (_, id) => {
      const species = source.mode === 'mixed' ? mix[id % mix.length] : source.mode;
      const position = { x: 100 + random() * 31, y: 190 + random() * 284 };
      const angle = (random() - 0.5) * source.spread * Math.PI / 90;
      const momentum = source.energy * (0.75 + random() * 0.7) * (species === 'alpha' ? 3.1 : 1);
      return { id, species, position, angle, momentum, emitted: id * 0.21 + random() * 0.1 };
    });
  }
  const plan = planSource(source);
  const particles: Particle[] = [];
  for (const batch of plan.batches) {
    const random = seeded(batchSeed(source.seed, batch.index));
    batch.counts.forEach((n, bin) => {
      for (let k = 0; k < n; k++) {
        const id = particles.length;
        const species = source.mode === 'mixed' ? mix[id % mix.length] : source.mode;
        const position = { x: 100 + random() * 31, y: 190 + random() * 284 };
        const angle = (random() - 0.5) * source.spread * Math.PI / 90;
        const momentum = source.energy * ENERGY_BINS[bin].momentum * (0.92 + random() * 0.16) * (species === 'alpha' ? 3.1 : 1);
        const emitted = batch.start + random() * (batch.end - batch.start);
        particles.push({ id, species, position, angle, momentum, emitted, batch: batch.index, bin });
      }
    });
  }
  return particles;
}
