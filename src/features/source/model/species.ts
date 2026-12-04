import { DURATION } from '../../../shared/geometry';
import type { EnergyBin, SourceConfig, Species, SpectrumConfig } from '../../../shared/types';

export const particleInfo: Record<Species, { label: string; symbol: string }> = {
  electron: { label: '电子', symbol: 'e−' },
  positron: { label: '正电子', symbol: 'e+' },
  alpha: { label: 'α 粒子', symbol: 'α' },
};

export const ENERGY_BINS: EnergyBin[] = [
  { label: '低能', momentum: 0.62 },
  { label: '中能', momentum: 1 },
  { label: '高能', momentum: 1.45 },
];

export function initialSpectrum(): SpectrumConfig {
  const width = DURATION / 4;
  const ratios = [[50, 35, 15], [15, 25, 60], [35, 40, 25], [40, 40, 20]];
  return {
    windows: ratios.map((value, i) => ({
      start: i * width,
      end: (i + 1) * width,
      ratios: value,
      caps: [null, null, i === 1 ? 1 : null],
    })),
    target: [34, 33, 33],
  };
}

export const initialSource: SourceConfig = { mode: 'mixed', count: 12, energy: 1, spread: 42, seed: 20 };
