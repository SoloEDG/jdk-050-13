import { HEIGHT, WIDTH } from '../../../shared/geometry';
import type { FieldConfig, Particle, Species, Trajectory, TrackPoint } from '../../../shared/types';
import { fieldAt } from '../model/field';

const STEP = 1 / 48;
const profile: Record<Species, { charge: number; signal: number; drag: number }> = {
  electron: { charge: -1, signal: 0.73, drag: 0.042 },
  positron: { charge: 1, signal: 0.67, drag: 0.04 },
  alpha: { charge: 2, signal: 0.93, drag: 0.14 },
};

function trace(particle: Particle, field: FieldConfig): Trajectory {
  const { charge, signal, drag } = profile[particle.species];
  let { x, y } = particle.position;
  let { angle, momentum } = particle;
  const points: TrackPoint[] = [];
  for (let sample = 0; sample < 235; sample++) {
    if (x < 16 || x > WIDTH - 16 || y < 16 || y > HEIGHT - 16 || momentum < 0.20) break;
    points.push({ x, y, time: particle.emitted + sample * STEP, signal: Math.min(1, signal + sample * 0.0008) });
    const speed = 155 + 31 * Math.sqrt(momentum);
    const turn = -charge * fieldAt(x, field) * 1.79 / momentum;
    const heading = angle + turn * STEP / 2;
    x += Math.cos(heading) * speed * STEP;
    y += Math.sin(heading) * speed * STEP;
    angle += turn * STEP;
    momentum -= drag * STEP;
  }
  return { particle, points };
}

export function simulate(particles: Particle[], field: FieldConfig): Trajectory[] {
  return particles.map(particle => trace(particle, field));
}
