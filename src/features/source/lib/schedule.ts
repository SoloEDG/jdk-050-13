import { clamp, DURATION } from '../../../shared/geometry';
import type { PhaseWindow, SourceConfig, SpectrumConfig } from '../../../shared/types';
import { ENERGY_BINS } from '../model/species';

export interface BatchPlan {
  index: number;
  start: number;
  end: number;
  quota: number;
  counts: number[];
  caps: (number | null)[];
  cappedBins: number[];
  overflow: number;
}

export interface SourceConflict {
  kind: 'cap-shortfall' | 'target-unreachable' | 'target-mismatch';
  bins: number[];
  windows: number[];
  message: string;
}

export interface SourcePlan {
  batches: BatchPlan[];
  totals: number[];
  targetTotals: number[];
  conflicts: SourceConflict[];
}

/** 每批随机种子：由主种子与批次号派生，批与批互不影响，保存工况后可复演。 */
export function batchSeed(seed: number, batch: number): number {
  return (Math.imul(seed >>> 0, 2654435761) + Math.imul(batch + 1, 974711)) >>> 0;
}

/** 最大余数法整数分摊：总和严格等于 total，平局按序号小者优先，完全确定。 */
export function apportion(total: number, weights: number[]): number[] {
  const n = weights.length;
  if (total <= 0 || n === 0) return weights.map(() => 0);
  const clean = weights.map(w => Math.max(0, w));
  const sum = clean.reduce((a, b) => a + b, 0);
  const share = sum > 0 ? clean.map(w => w / sum) : clean.map(() => 1 / n);
  const ideal = share.map(s => s * total);
  const counts = ideal.map(Math.floor);
  const rest = total - counts.reduce((a, b) => a + b, 0);
  const order = ideal.map((value, index) => ({ frac: value - Math.floor(value), index }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (let k = 0; k < rest; k++) counts[order[k].index]++;
  return counts;
}

/**
 * 单窗整数分配：先按比例分摊，越限档钉在上限并把余量逐轮重分给未受限档。
 * 若上限总和低于配额（不可行），为保住总强度按上限比例最小越限，溢出量记入 overflow。
 */
export function allocateCapped(quota: number, ratios: number[], caps: (number | null)[]):
  { counts: number[]; cappedBins: number[]; overflow: number } {
  const n = ratios.length;
  const counts = new Array<number>(n).fill(0);
  const pinned = new Array<boolean>(n).fill(false);
  const cappedBins: number[] = [];
  let remaining = quota;
  for (;;) {
    const free: number[] = [];
    for (let i = 0; i < n; i++) if (!pinned[i]) free.push(i);
    if (remaining <= 0 || free.length === 0) break;
    const give = apportion(remaining, free.map(i => ratios[i]));
    let worst = -1;
    let worstExcess = 0;
    for (let k = 0; k < free.length; k++) {
      const cap = caps[free[k]];
      if (cap !== null && give[k] > cap && (give[k] - cap > worstExcess || worst < 0)) {
        worst = k;
        worstExcess = give[k] - cap;
      }
    }
    if (worst < 0) {
      for (let k = 0; k < free.length; k++) counts[free[k]] += give[k];
      remaining = 0;
    } else {
      const bin = free[worst];
      counts[bin] = caps[bin] as number;
      pinned[bin] = true;
      cappedBins.push(bin);
      remaining -= counts[bin];
    }
  }
  let overflow = 0;
  if (remaining > 0) {
    overflow = remaining;
    const weights = caps.map(cap => cap ?? 0);
    const extra = apportion(remaining, weights.some(w => w > 0) ? weights : ratios);
    for (let i = 0; i < n; i++) counts[i] += extra[i];
  }
  return { counts, cappedBins, overflow };
}

/** 窗按起点排序并裁剪重叠，保持半开区间 [start, end)：边界粒子只属于一个窗。 */
export function normalizeWindows(spectrum: SpectrumConfig): PhaseWindow[] {
  const sorted = spectrum.windows
    .map(w => ({ ...w, start: clamp(w.start, 0, DURATION), end: clamp(w.end, 0, DURATION) }))
    .filter(w => w.end > w.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  return sorted.map((w, i) => {
    const next = sorted[i + 1];
    return next ? { ...w, end: Math.min(w.end, next.start) } : w;
  }).filter(w => w.end > w.start);
}

/** 半开区间查找：t 落在 [start, end) 内返回该窗序号，边界只属一窗。 */
export function windowAt(windows: PhaseWindow[], t: number): number {
  return windows.findIndex(w => t >= w.start && t < w.end);
}

const fallbackSpectrum: SpectrumConfig = {
  windows: [{ start: 0, end: DURATION, ratios: [1, 1, 1], caps: [null, null, null] }],
  target: [1, 1, 1],
};

/**
 * 发射分配计划：窗配额按窗长分摊（总强度不随相位改变），窗内按能档比例整数分配，
 * 上限不可行时保总量并记冲突；目标谱不可达时标明受限的相位组。
 */
export function planSource(source: SourceConfig): SourcePlan {
  const spectrum = source.spectrum ?? fallbackSpectrum;
  const windows = normalizeWindows(spectrum);
  const binCount = ENERGY_BINS.length;
  const quotas = apportion(source.count, windows.map(w => w.end - w.start));
  const batches: BatchPlan[] = windows.map((w, index) => {
    const caps = Array.from({ length: binCount }, (_, i) => w.caps[i] ?? null);
    const { counts, cappedBins, overflow } = allocateCapped(quotas[index], w.ratios, caps);
    return { index, start: w.start, end: w.end, quota: quotas[index], counts, caps, cappedBins, overflow };
  });
  const totals = Array.from({ length: binCount }, (_, bin) =>
    batches.reduce((sum, batch) => sum + batch.counts[bin], 0));
  const targetTotals = apportion(source.count, spectrum.target);
  const conflicts: SourceConflict[] = [];

  for (const batch of batches) {
    if (batch.overflow > 0) {
      conflicts.push({
        kind: 'cap-shortfall', bins: batch.cappedBins, windows: [batch.index],
        message: `第 ${batch.index + 1} 窗上限总和低于配额，${batch.overflow} 个粒子被迫越限发射（总强度优先，请放宽上限）`,
      });
    }
  }

  const maxTotal = (bin: number) => batches.reduce((sum, batch) =>
    sum + Math.min(batch.caps[bin] ?? batch.quota, batch.quota), 0);
  const minTotal = (bin: number) => batches.reduce((sum, batch) => {
    const others = batch.caps.reduce((s: number, cap, i) => i === bin ? s : s + Math.min(cap ?? batch.quota, batch.quota), 0);
    return sum + Math.max(0, batch.quota - others);
  }, 0);
  const mismatched: number[] = [];
  for (let bin = 0; bin < binCount; bin++) {
    const cappedWindows = batches.filter(batch =>
      batch.caps[bin] !== null && (batch.caps[bin] as number) < batch.quota).map(batch => batch.index);
    if (targetTotals[bin] > maxTotal(bin) || targetTotals[bin] < minTotal(bin)) {
      conflicts.push({
        kind: 'target-unreachable', bins: [bin], windows: cappedWindows,
        message: `${ENERGY_BINS[bin].label}档目标 ${targetTotals[bin]} 超出可达范围 ` +
          `${minTotal(bin)}–${maxTotal(bin)}：相位组 ${cappedWindows.map(w => `W${w + 1}`).join('、') || '（无）'} 的上限与之冲突`,
      });
    } else if (totals[bin] !== targetTotals[bin]) {
      mismatched.push(bin);
    }
  }
  if (mismatched.length > 0) {
    const binding = batches.filter(batch => batch.cappedBins.length > 0).map(batch => batch.index);
    conflicts.push({
      kind: 'target-mismatch', bins: mismatched, windows: binding,
      message: `实际合计 ${totals.join('/')} 与目标 ${targetTotals.join('/')} 不符` +
        (binding.length > 0 ? `；W${binding.map(w => w + 1).join('、W')} 的上限正在约束调整空间` : '；可调整各窗比例达成'),
    });
  }
  return { batches, totals, targetTotals, conflicts };
}
