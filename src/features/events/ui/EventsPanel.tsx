import { Filter as FilterIcon, Flag, Crosshair } from 'lucide-react';
import { useState } from 'react';
import type { Detection, Mark } from '../../../shared/types';
import { chargeLabels, type Filter } from '../model/filters';

interface Props {
  events: Detection[]; total: number; chosen: Detection | undefined; filter: Filter; paused: boolean; marks: Mark[];
  change: (value: Filter) => void; select: (id: string) => void; mark: (text: string) => void; removeMark: (id: string) => void;
}

export function EventsPanel({ events, total, chosen, filter, paused, marks, change, select, mark, removeMark }: Props) {
  const [text, setText] = useState('');
  return <section className="section events" aria-label="事件筛选">
    <h2><FilterIcon size={17}/> 事件筛选 <span className="badge mono" data-testid="event-counter">{events.length} / {total}</span></h2>
    <label className="line-field"><span>电荷类别</span><select aria-label="电荷类别" value={filter.charge} onChange={e => change({ ...filter, charge: e.target.value as Filter['charge'] })}><option value="all">全部事件</option>{Object.entries(chargeLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
    <label className="range-label"><span>最低置信度 <output>{Math.round(filter.minimum * 100)}%</output></span><input aria-label="最低置信度" type="range" min={0} max={1} step=".01" value={filter.minimum} onChange={e => change({ ...filter, minimum: +e.target.value })}/></label>
    <label className="check"><input type="checkbox" checked={filter.overlaps} onChange={e => change({ ...filter, overlaps: e.target.checked })}/> 仅含重叠观测</label>
    <div className="event-list" aria-label="识别事件列表">{events.length ? events.map((event, index) =>
      <button className="event-row" key={event.id} aria-pressed={event.id === chosen?.id} onClick={() => select(event.id)}>
        <i className={`dot ${event.charge}`}/><span><strong>事件 {String(index + 1).padStart(2, '0')}</strong><small>{chargeLabels[event.charge]} · {event.points.length} 点{event.merged ? ` · ${event.merged} 重叠` : ''}</small></span><b className="mono">{Math.round(event.confidence * 100)}%</b>
      </button>) : <p className="empty">当前条件下无匹配事件</p>}</div>
    {chosen && <div className="event-detail"><Crosshair size={14}/><span>曲率半径 {chosen.radius === null ? '—' : `${(chosen.radius / 10).toFixed(1)} mm`}</span><span>{chosen.merged} 重叠点</span></div>}
    <form className="mark-form" onSubmit={e => { e.preventDefault(); if (text.trim() && chosen && paused) { mark(text.trim()); setText(''); } }}>
      <input aria-label="轨迹标注" placeholder="轨迹标注" value={text} maxLength={100} disabled={!paused || !chosen} onChange={e => setText(e.target.value)}/>
      <button type="submit" className="icon" aria-label="添加标注" title="添加标注" disabled={!paused || !chosen || !text.trim()}><Flag size={15}/></button>
    </form>
    {marks.length > 0 && <ul className="mark-list">{marks.map(value => <li key={value.id}><span>{value.text}</span><button className="icon" title="移除标注" aria-label={`移除标注 ${value.text}`} onClick={() => removeMark(value.id)}>×</button></li>)}</ul>}
  </section>;
}
