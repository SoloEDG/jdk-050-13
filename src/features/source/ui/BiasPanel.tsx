import { Scale } from 'lucide-react';
import { ENERGY_BINS } from '../model/species';
import type { BiasReport } from '../lib/bias';

interface Props { report: BiasReport }

const pct = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)}%`;

export function BiasPanel({ report }: Props) {
  const warned = report.batches.some(batch => batch.cappedMostDetectable);
  return <section className="section bias" aria-label="检出偏差对照">
    <h2><Scale size={17}/> 检出偏差对照</h2>
    <table className="bias-table mono">
      <thead><tr><th>窗</th><th>配额</th><th>轨迹</th><th>检出</th><th>效率</th>{ENERGY_BINS.map(bin => <th key={bin.label}>{bin.label} 发→检</th>)}</tr></thead>
      <tbody>
        {report.batches.map(batch => <tr key={batch.index} className={batch.cappedMostDetectable ? 'flagged' : ''}>
          <td>W{batch.index + 1}</td><td>{batch.quota}</td><td>{batch.tracked}</td><td>{batch.detected}</td>
          <td>{pct(batch.efficiency)}</td>
          {batch.bins.map(row => <td key={row.bin}>{row.emitted}→{row.detected}</td>)}
        </tr>)}
      </tbody>
      <tfoot><tr><td>合计</td><td>{report.totals.reduce((s, r) => s + r.emitted, 0)}</td><td>—</td>
        <td>{report.totals.reduce((s, r) => s + r.detected, 0)}</td><td>—</td>
        {report.totals.map(row => <td key={row.bin}>{row.emitted}→{row.detected}</td>)}</tr></tfoot>
    </table>
    <p className="bias-note">检出 = 可重建轨迹（≥5 观测点）。各档检出放大率：{report.totals.map(row => `${ENERGY_BINS[row.bin].label} ×${row.lift === null ? '—' : row.lift.toFixed(2)}`).join('，')}</p>
    {warned && <p className="bias-warn" role="alert">⚠ {report.batches.filter(b => b.cappedMostDetectable).map(b => `W${b.index + 1}`).join('、')}：
      最易检出的能档正受上限约束，检出分布不代表真实发射；禁止用检出分布反调发射比例（将破坏总强度）。</p>}
    <p className="bias-note">若按各窗检出率反调配额，窗间强度将漂移 ±{Math.round(report.maxRateDrift * 100)}%——发射分配保持原计划，不随检出改变。</p>
  </section>;
}
