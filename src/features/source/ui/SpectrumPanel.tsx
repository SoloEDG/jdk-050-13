import { AlertTriangle } from 'lucide-react';
import { DURATION } from '../../../shared/geometry';
import type { SourceConfig } from '../../../shared/types';
import { ENERGY_BINS } from '../model/species';
import type { SourcePlan } from '../lib/schedule';

interface Props { source: SourceConfig; plan: SourcePlan; change: (value: SourceConfig) => void }

export function SpectrumPanel({ source, plan, change }: Props) {
  const spectrum = source.spectrum;
  if (!spectrum) return null;

  function update(recipe: (draft: SourceConfig['spectrum'] & object) => void) {
    const draft = structuredClone(spectrum!);
    recipe(draft);
    change({ ...source, spectrum: draft });
  }
  function setWindowCount(n: number) {
    update(draft => {
      const width = DURATION / n;
      draft.windows = Array.from({ length: n }, (_, i) => {
        const kept = draft.windows[Math.min(i, draft.windows.length - 1)];
        return { start: i * width, end: (i + 1) * width, ratios: [...kept.ratios], caps: [...kept.caps] };
      });
    });
  }

  return <div className="spectrum" aria-label="合成能谱">
    <label className="line-field"><span>相位窗数</span><select aria-label="相位窗数" value={spectrum.windows.length}
      onChange={e => setWindowCount(+e.target.value)}>{[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} 窗</option>)}</select></label>
    <div className="spectrum-windows">
      {spectrum.windows.map((w, i) => {
        const batch = plan.batches[i];
        return <div className="spectrum-window" key={i}>
          <header><span>W{i + 1} · {w.start.toFixed(2)}–{w.end.toFixed(2)} s</span><span>配额 {batch?.quota ?? 0}</span></header>
          <div className="spectrum-grid">
            {ENERGY_BINS.map((bin, b) => <label key={bin.label}>{bin.label} %
              <input type="number" min={0} max={100} value={w.ratios[b]} aria-label={`W${i + 1} ${bin.label}比例`}
                onChange={e => update(draft => { draft.windows[i].ratios[b] = Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))); })}/>
            </label>)}
          </div>
          <div className="spectrum-grid caps">
            {ENERGY_BINS.map((bin, b) => <label key={bin.label}>{bin.label}上限
              <input type="number" min={0} max={99} placeholder="∞" value={w.caps[b] ?? ''} aria-label={`W${i + 1} ${bin.label}上限`}
                onChange={e => update(draft => {
                  draft.windows[i].caps[b] = e.target.value === '' ? null : Math.min(99, Math.max(0, Math.round(Number(e.target.value))));
                })}/>
            </label>)}
          </div>
          <p className="spectrum-actual mono">实发 {batch ? batch.counts.join(' / ') : '—'}{batch && batch.overflow > 0 ? `（越限 +${batch.overflow}）` : ''}</p>
        </div>;
      })}
    </div>
    <div className="spectrum-window target">
      <header><span>全周期目标谱</span><span>合计 {plan.targetTotals.join(' / ')}</span></header>
      <div className="spectrum-grid">
        {ENERGY_BINS.map((bin, b) => <label key={bin.label}>{bin.label} %
          <input type="number" min={0} max={100} value={spectrum.target[b]} aria-label={`目标 ${bin.label}比例`}
            onChange={e => update(draft => { draft.target[b] = Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))); })}/>
        </label>)}
      </div>
      <p className="spectrum-actual mono">实发合计 {plan.totals.join(' / ')}（总数恒为 {source.count}）</p>
    </div>
    {plan.conflicts.length > 0 && <ul className="conflict-list" aria-label="约束冲突">
      {plan.conflicts.map((conflict, i) => <li key={i}><AlertTriangle size={12}/><span>{conflict.message}</span></li>)}
    </ul>}
  </div>;
}
