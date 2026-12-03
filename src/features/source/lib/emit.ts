import { seeded } from '../../../shared/geometry';
import type { Particle, SourceConfig, Species } from '../../../shared/types';

const mix: Species[] = ['electron', 'positron', 'alpha', 'electron', 'positron'];

export function emitParticles(source: SourceConfig): Particle[] {
  const random = seeded(source.seed);
  return Array.from({ length: source.count }, (_, id) => {
    const species = source.mode === 'mixed' ? mix[id % mix.length] : source.mode;
    const position = { x: 100 + random() * 31, y: 190 + random() * 284 };
    const angle = (random() - 0.5) * source.spread * Math.PI / 90;
    const momentum = source.energy * (0.75 + random() * 0.7) * (species === 'alpha' ? 3.1 : 1);
    return { id, species, position, angle, momentum, emitted: id * 0.21 + random() * 0.1 };
  });
}
