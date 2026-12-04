import type { Particle, Trajectory } from '../../../shared/types';
import { ENERGY_BINS } from '../model/species';
import type { SourcePlan } from './schedule';

/** 与事件重建 linkHits 一致的可重建阈值：至少 5 个观测点才成轨。 */
export const DETECT_MIN = 5;

export interface BinBias {
  bin: number;
  emitted: number;
  detected: number;
  efficiency: number | null;
  lift: number | null;
}

export interface BatchBias {
  index: number;
  start: number;
  end: number;
  quota: number;
  tracked: number;
  detected: number;
  efficiency: number | null;
  bins: BinBias[];
  cappedMostDetectable: boolean;
  naiveQuota: number;
}

export interface BiasReport {
  batches: BatchBias[];
  totals: BinBias[];
  maxRateDrift: number;
}

/**
 * 发射分配与检出偏差对照：按批核对实际计数、模拟轨迹与检出数。
 * 只测量偏差，绝不用检出分布反调发射比例——那会破坏总强度不变约束；
 * naiveQuota / maxRateDrift 仅用于展示若反调将造成的窗间强度漂移。
 */
export function compareDetection(plan: SourcePlan, particles: Particle[], trajectories: Trajectory[], samples: number[]): BiasReport {
  const binCount = ENERGY_BINS.length;
  const batches = plan.batches.map(batch => {
    const emitted = new Array<number>(binCount).fill(0);
    const detected = new Array<number>(binCount).fill(0);
    let tracked = 0;
    particles.forEach((particle, i) => {
      if (particle.batch !== batch.index) return;
      const bin = particle.bin ?? 0;
      emitted[bin]++;
      if (samples[i] >= DETECT_MIN) detected[bin]++;
      if (trajectories[i] && trajectories[i].points.length > 0) tracked++;
    });
    const bins: BinBias[] = emitted.map((n, bin) => ({
      bin, emitted: n, detected: detected[bin],
      efficiency: n > 0 ? detected[bin] / n : null,
      lift: null,
    }));
    const totalDetected = detected.reduce((a, b) => a + b, 0);
    const maxEff = bins.reduce((best, row) => Math.max(best, row.efficiency ?? -1), -1);
    const cappedMostDetectable = maxEff >= 0 && batch.cappedBins.some(bin => {
      const efficiency = bins[bin].efficiency;
      return efficiency !== null && efficiency >= maxEff - 1e-9;
    });
    return {
      index: batch.index, start: batch.start, end: batch.end, quota: batch.quota,
      tracked, detected: totalDetected,
      efficiency: batch.quota > 0 ? totalDetected / batch.quota : null,
      bins,
      cappedMostDetectable,
      naiveQuota: batch.quota,
    } as BatchBias;
  });

  const totalEmitted = batches.reduce((sum, batch) => sum + batch.quota, 0);
  const rawNaive = batches.map(batch =>
    batch.efficiency !== null && batch.efficiency > 0 ? batch.quota / batch.efficiency : batch.quota);
  const rawSum = rawNaive.reduce((a, b) => a + b, 0);
  const norm = rawSum > 0 ? totalEmitted / rawSum : 1;
  let maxRateDrift = 0;
  batches.forEach((batch, i) => {
    batch.naiveQuota = rawNaive[i] * norm;
    const width = batch.end - batch.start;
    if (width > 0 && batch.quota > 0) {
      maxRateDrift = Math.max(maxRateDrift, Math.abs(batch.naiveQuota - batch.quota) / batch.quota);
    }
  });

  const grandEmitted = particles.length;
  const grandDetected = batches.reduce((sum, batch) => sum + batch.detected, 0);
  const totals: BinBias[] = Array.from({ length: binCount }, (_, bin) => {
    const emitted = batches.reduce((sum, batch) => sum + batch.bins[bin].emitted, 0);
    const detected = batches.reduce((sum, batch) => sum + batch.bins[bin].detected, 0);
    const emittedShare = grandEmitted > 0 ? emitted / grandEmitted : 0;
    const detectedShare = grandDetected > 0 ? detected / grandDetected : 0;
    return {
      bin, emitted, detected,
      efficiency: emitted > 0 ? detected / emitted : null,
      lift: emittedShare > 0 ? detectedShare / emittedShare : null,
    };
  });
  return { batches, totals, maxRateDrift };
}
