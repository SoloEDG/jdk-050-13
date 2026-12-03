import { useEffect, useRef } from 'react';
import { Crosshair, Grid2X2 } from 'lucide-react';
import { HEIGHT, WIDTH } from '../../../shared/geometry';
import type { Detection, FieldConfig, Hit, Mark, Point } from '../../../shared/types';
import { fixed } from '../../../shared/numbers';
import { drawPlate } from '../lib/render';

interface Props {
  hits: Hit[]; detections: Detection[]; selected: string; time: number; field: FieldConfig; marks: Mark[];
  grid: boolean; reconstructed: boolean; switchGrid: () => void; switchView: () => void; pick: (point: Point) => void;
}

export function Chamber(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) drawPlate(ctx, props);
  }, [props.hits, props.detections, props.selected, props.time, props.field, props.marks, props.grid, props.reconstructed]);
  return <section aria-label="轨迹成像" className="chamber">
    <div className="plate-toolbar"><h2><Crosshair size={17}/> 轨迹成像</h2><div className="plate-tools"><button className="switch-button" aria-pressed={props.reconstructed} onClick={props.switchView}>{props.reconstructed ? '重建轨迹' : '原始观测'}</button><button className="icon" aria-label="网格" title="切换坐标网格" aria-pressed={props.grid} onClick={props.switchGrid}><Grid2X2 size={15}/></button></div></div>
    <div className="plate">
      <canvas width={WIDTH} height={HEIGHT} ref={canvas} aria-label="云室粒子轨迹图" onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        props.pick({ x: (event.clientX - rect.left) * WIDTH / rect.width, y: (event.clientY - rect.top) * HEIGHT / rect.height });
      }}/>
      <div className="plate-corner"><i/>{props.field.layout === 'off' ? 'B 关闭' : `B ${fixed(props.field.strength)} T`}</div>
    </div>
    <div className="plate-meta"><span><i className="dot negative"/>负电荷</span><span><i className="dot positive"/>正电荷</span><span><i className="dot unclear"/>待确认</span><span className="mono stats">{props.hits.length} 观测点 · {props.hits.filter(hit => hit.merged > 1).length} 重叠</span></div>
  </section>;
}
