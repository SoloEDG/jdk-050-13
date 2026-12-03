import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { DURATION } from '../shared/geometry';
import { seconds } from '../shared/numbers';

interface Props { time: number; running: boolean; toggle: () => void; reset: () => void; seek: (value: number) => void; step: () => void }

export function Transport({ time, running, toggle, reset, seek, step }: Props) {
  return <section className="transport" aria-label="实验时间控制">
    <div className="transport-top">
      <button className="primary" onClick={toggle} aria-label={running ? '暂停实验' : '播放实验'}>{running ? <Pause size={15}/> : <Play size={15}/>} {running ? '暂停' : '播放'}</button>
      <button className="icon" onClick={reset} aria-label="回到起点" title="回到起点"><RotateCcw size={16}/></button>
      <button className="icon" onClick={step} disabled={running || time >= DURATION} aria-label="前进一帧" title="前进一帧"><StepForward size={16}/></button>
      <span className="transport-time mono" data-testid="experiment-time">{seconds(time)} <small>/ {seconds(DURATION)} s</small></span>
    </div>
    <input className="time-range" type="range" aria-label="实验时刻" min={0} max={DURATION} step=".01" value={time} onChange={e => seek(+e.target.value)}/>
    <div className="time-ticks mono"><span>0 s</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7 s</span></div>
  </section>;
}
