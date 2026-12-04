import { Aperture, Shuffle } from 'lucide-react';
import type { SourceConfig, SourceMode } from '../../../shared/types';
import { initialSpectrum, particleInfo } from '../model/species';
import type { SourcePlan } from '../lib/schedule';
import { SpectrumPanel } from './SpectrumPanel';

const modes: SourceMode[] = ['mixed', 'electron', 'positron', 'alpha'];
interface Props { value: SourceConfig; plan: SourcePlan; change: (value: SourceConfig) => void }

export function SourcePanel({ value, plan, change }: Props) {
  return <section className="section" aria-label="粒子源">
    <h2><Aperture size={17} /> 粒子源</h2>
    <div className="segment source-mode" aria-label="发射粒子">{modes.map(mode =>
      <button type="button" key={mode} title={mode === 'mixed' ? '混合粒子' : particleInfo[mode].label} aria-pressed={mode === value.mode}
        onClick={() => change({ ...value, mode })}>{mode === 'mixed' ? '混合' : particleInfo[mode].symbol}</button>)}</div>
    <label className="range-label"><span>发射数量 <output>{value.count}</output></span><input aria-label="发射数量" type="range" min={1} max={24} value={value.count} onChange={e => change({ ...value, count: +e.target.value })}/></label>
    <label className="range-label"><span>{value.spectrum ? '基准能量' : '初始能量'} <output>{value.energy.toFixed(2)} a.u.</output></span><input aria-label="初始能量" type="range" min=".45" max="2.1" step=".05" value={value.energy} onChange={e => change({ ...value, energy: +e.target.value })}/></label>
    <label className="range-label"><span>发散角 <output>{value.spread}°</output></span><input aria-label="发散角" type="range" min={0} max={75} value={value.spread} onChange={e => change({ ...value, spread: +e.target.value })}/></label>
    <label className="check"><input type="checkbox" checked={!!value.spectrum} onChange={e => change({ ...value, spectrum: e.target.checked ? initialSpectrum() : undefined })}/> 合成能谱（周期可调，总强度恒定）</label>
    {value.spectrum && <SpectrumPanel source={value} plan={plan} change={change}/>}
    <div className="line-field"><label htmlFor="source-seed">随机种子</label><input id="source-seed" type="number" min={0} max={999999} value={value.seed} onChange={e => change({ ...value, seed: Math.min(999999, Math.max(0, Math.round(Number(e.target.value)))) })}/><button className="icon" title="更换种子" aria-label="更换种子" onClick={() => change({ ...value, seed: (value.seed * 193 + 673) % 1000000 })}><Shuffle size={15}/></button></div>
  </section>;
}
