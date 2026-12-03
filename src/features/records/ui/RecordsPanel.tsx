import { BookOpen, Download, FolderUp, Save, Play } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Trial } from '../../../shared/types';
import { downloadTrial } from '../lib/exchange';

interface Props { trials: Trial[]; status: string; save: (title: string) => void; open: (trial: Trial) => void; read: (file: File) => void }

export function RecordsPanel({ trials, status, save, open, read }: Props) {
  const [title, setTitle] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  return <section className="section records" aria-label="实验记录">
    <h2><BookOpen size={17}/> 实验记录 <button className="icon" aria-label="导入实验记录" title="导入记录" onClick={() => picker.current?.click()}><FolderUp size={16}/></button></h2>
    <input hidden type="file" accept=".json,application/json" ref={picker} onChange={event => {
      const file = event.target.files?.[0];
      if (file) read(file);
      event.target.value = '';
    }}/>
    <form className="mark-form" onSubmit={event => { event.preventDefault(); save(title.trim()); setTitle(''); }}>
      <input aria-label="实验名称" placeholder="实验名称" maxLength={80} value={title} onChange={e => setTitle(e.target.value)}/>
      <button className="icon" type="submit" aria-label="保存实验" title="保存实验"><Save size={15}/></button>
    </form>
    {trials.length ? <ul className="trial-list">{trials.map(trial => <li key={trial.id}>
      <button className="trial-entry" title="重现实验" onClick={() => open(trial)}><Play size={13}/><span>{trial.title}<small>{trial.count} 识别事件 · {trial.marks.length} 标记</small></span></button>
      <button className="icon" aria-label={`下载 ${trial.title}`} title="下载实验记录" onClick={() => downloadTrial(trial)}><Download size={15}/></button>
    </li>)}</ul> : <p className="empty">暂无实验记录</p>}
    <p role="status" className="record-status">{status}</p>
  </section>;
}
