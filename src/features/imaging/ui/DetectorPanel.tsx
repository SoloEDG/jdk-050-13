import { ScanLine } from 'lucide-react';
import type { DetectorConfig } from '../../../shared/types';

interface Props { value: DetectorConfig; change: (value: DetectorConfig) => void }

export function DetectorPanel({ value, change }: Props) {
  return <section className="section" aria-label="探测条件">
    <h2><ScanLine size={17}/> 探测条件</h2>
    <label className="range-label"><span>触发阈值 <output>{value.threshold.toFixed(2)}</output></span><input aria-label="触发阈值" type="range" min=".05" max=".94" step=".01" value={value.threshold} onChange={e => change({ ...value, threshold: +e.target.value })}/></label>
    <label className="range-label"><span>采样像元 <output>{value.resolution} px</output></span><input aria-label="采样像元" type="range" min={4} max={36} step={1} value={value.resolution} onChange={e => change({ ...value, resolution: +e.target.value })}/></label>
    <label className="range-label"><span>曝光窗口 <output>{value.exposure.toFixed(1)} s</output></span><input aria-label="曝光窗口" type="range" min=".4" max="7" step=".1" value={value.exposure} onChange={e => change({ ...value, exposure: +e.target.value })}/></label>
  </section>;
}
