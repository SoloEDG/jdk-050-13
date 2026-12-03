import type { SourceConfig, Species } from '../../../shared/types';

export const particleInfo: Record<Species, { label: string; symbol: string }> = {
  electron: { label: '电子', symbol: 'e−' },
  positron: { label: '正电子', symbol: 'e+' },
  alpha: { label: 'α 粒子', symbol: 'α' },
};
export const initialSource: SourceConfig = { mode: 'mixed', count: 12, energy: 1, spread: 42, seed: 20 };
