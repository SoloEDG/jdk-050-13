import { useMemo, useState } from 'react';
import { Atom, CircleDot, PanelLeft } from 'lucide-react';
import type { Experiment, Mark, Trial } from '../shared/types';
import { DURATION } from '../shared/geometry';
import { experimentKey } from '../shared/configKey';
import { emitParticles, initialSource, planSource, compareDetection, SourcePanel, BiasPanel } from '../features/source';
import { FieldPanel, initialField, simulate } from '../features/field';
import { Chamber, DetectorPanel, initialDetector, observeDetailed, visibleHits } from '../features/imaging';
import { EventsPanel, filterEvents, initialFilter, nearestEvent, reconstruct } from '../features/events';
import { importTrial, makeTrial, RecordsPanel, readTrials, writeTrials } from '../features/records';
import { useClock } from './useClock';
import { Transport } from './Transport';

const initial: Experiment = { source: initialSource, field: initialField, detector: initialDetector };

export function App() {
  const [experiment, setExperiment] = useState(initial);
  const [filter, setFilter] = useState(initialFilter);
  const [selected, setSelected] = useState('');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [grid, setGrid] = useState(true);
  const [reconstructed, setReconstructed] = useState(true);
  const [library, setLibrary] = useState(readTrials);
  const clock = useClock();

  const plan = useMemo(() => planSource(experiment.source), [experiment.source]);
  const particles = useMemo(() => emitParticles(experiment.source), [experiment.source]);
  const trajectories = useMemo(() => simulate(particles, experiment.field), [particles, experiment.field]);
  const plate = useMemo(() => observeDetailed(trajectories, experiment.detector, experiment.source.seed), [trajectories, experiment.detector, experiment.source.seed]);
  const hits = useMemo(() => visibleHits(plate.hits, clock.time, experiment.detector), [plate, clock.time, experiment.detector]);
  const report = useMemo(() => experiment.source.spectrum ? compareDetection(plan, particles, trajectories, plate.samples) : null,
    [experiment.source.spectrum, plan, particles, trajectories, plate]);
  const events = useMemo(() => reconstruct(hits, experiment.field), [hits, experiment.field]);
  const active = filterEvents(events, filter);
  const chosen = active.find(event => event.id === selected);
  const key = experimentKey(experiment);
  const currentMarks = marks.filter(mark => mark.configKey === key);
  const hitKeys = new Set(hits.map(hit => hit.key));
  const visibleMarks = currentMarks.filter(mark => hitKeys.has(mark.hitKey));

  function changeExperiment<K extends keyof Experiment>(part: K, value: Experiment[K]) {
    setExperiment(previous => ({ ...previous, [part]: value }));
    setSelected('');
  }
  function updateLibrary(trial: Trial, message: string) {
    const trials = [trial, ...library.trials.filter(item => item.id !== trial.id)].slice(0, 15);
    try { writeTrials(trials); }
    catch { message = '本地存储空间不足，本次记录可下载'; }
    setLibrary({ trials, message });
  }
  function openTrial(trial: Trial) {
    clock.pause();
    clock.seek(trial.time);
    setExperiment(trial.experiment);
    setMarks(trial.marks);
    setSelected('');
    setFilter(initialFilter);
    setLibrary(current => ({ ...current, message: `已恢复 ${trial.title}` }));
  }
  function markEvent(text: string) {
    if (!chosen || clock.running) return;
    const hit = chosen.points[Math.floor(chosen.points.length / 2)];
    setMarks(current => [...current.slice(-99), { id: crypto.randomUUID(), hitKey: hit.key,
      at: { x: hit.x, y: hit.y }, time: clock.time, text, configKey: key }]);
  }

  return <main className="lab">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Atom size={25}/></div><div><span className="edition mono">CLOUD CHAMBER / 020</span><h1>云室粒子轨迹实验台</h1></div></div>
      <div className="stage-state mono"><CircleDot size={12}/> {clock.running ? '采集中' : '已暂停'}</div>
    </header>
    <div className="workbench">
      <aside className="controls" aria-label="实验设置">
        <div className="column-heading"><PanelLeft size={14}/> 实验设置</div>
        <SourcePanel value={experiment.source} plan={plan} change={value => changeExperiment('source', value)}/>
        <FieldPanel value={experiment.field} change={value => changeExperiment('field', value)}/>
        <DetectorPanel value={experiment.detector} change={value => changeExperiment('detector', value)}/>
      </aside>
      <div className="stage">
        <Chamber hits={hits} detections={active} selected={chosen?.id ?? ''} time={clock.time} field={experiment.field} marks={visibleMarks} grid={grid} reconstructed={reconstructed} switchGrid={() => setGrid(!grid)} switchView={() => setReconstructed(!reconstructed)} pick={point => setSelected(nearestEvent(active, point))}/>
        <Transport time={clock.time} running={clock.running} toggle={clock.toggle} reset={() => { clock.pause(); clock.seek(0); setSelected(''); }} seek={time => { clock.pause(); clock.seek(time); }} step={() => clock.seek(Math.min(DURATION, clock.time + 1 / 16))}/>
      </div>
      <aside className="analysis" aria-label="分析与记录">
        {report && <BiasPanel report={report}/>}
        <EventsPanel events={active} total={events.length} chosen={chosen} filter={filter} paused={!clock.running} marks={currentMarks} change={setFilter} select={setSelected} mark={markEvent} removeMark={id => setMarks(current => current.filter(mark => mark.id !== id))}/>
        <RecordsPanel trials={library.trials} status={library.message} open={openTrial}
          save={title => updateLibrary(makeTrial(title || `实验 ${new Date().toLocaleTimeString('zh-CN')}`, experiment, clock.time, currentMarks, events.length), '实验已保存')}
          read={file => { void importTrial(file).then(trial => updateLibrary(trial, '记录已导入')).catch(error => setLibrary(current => ({ ...current, message: error.message }))); }}/>
      </aside>
    </div>
    <footer className="footer mono"><span>JDK-020 / 合成二维观测</span><span>磁感应强度 T · 长度 mm · 时间 s</span></footer>
  </main>;
}
