import { HEIGHT, WIDTH, seeded } from '../../../shared/geometry';
import type { Detection, FieldConfig, Hit, Mark } from '../../../shared/types';

const colors = { negative: '#79e8cc', positive: '#f7c783', unclear: '#e6a2c3' };
const random = seeded(43);
const grain = Array.from({ length: 2450 }, () => [random() * WIDTH, random() * HEIGHT, random() * 0.33]);

interface Plate { hits: Hit[]; detections: Detection[]; selected: string; time: number; field: FieldConfig; marks: Mark[]; grid: boolean; reconstructed: boolean }

export function drawPlate(ctx: CanvasRenderingContext2D, plate: Plate) {
  const background = ctx.createRadialGradient(610, 302, 42, 510, 340, 660);
  background.addColorStop(0, '#17382f');
  background.addColorStop(.65, '#0e221d');
  background.addColorStop(1, '#091612');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const [x, y, opacity] of grain) {
    ctx.fillStyle = `rgba(180,230,198,${opacity * .26})`;
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  if (plate.grid) {
    ctx.strokeStyle = '#699a8b29';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 50; x < WIDTH; x += 50) { ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); }
    for (let y = 55; y < HEIGHT; y += 55) { ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); }
    ctx.stroke();
  }
  if (plate.field.layout === 'split') {
    const split = plate.field.split * WIDTH;
    ctx.fillStyle = '#da928619';
    ctx.fillRect(split, 0, WIDTH - split, HEIGHT);
    ctx.strokeStyle = '#f2aa7c9c';
    ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(split, 0); ctx.lineTo(split, HEIGHT); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const hit of plate.hits) {
    const alpha = Math.max(.23, 0.83 - (plate.time - hit.time) * .10) * hit.signal;
    ctx.fillStyle = `rgba(184,243,219,${alpha * .25})`;
    ctx.beginPath(); ctx.arc(hit.x, hit.y, hit.merged > 1 ? 7 : 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(225,255,238,${alpha})`;
    ctx.beginPath(); ctx.arc(hit.x, hit.y, hit.merged > 1 ? 2.8 : 1.9, 0, Math.PI * 2); ctx.fill();
  }
  for (const track of plate.detections) {
    const selected = plate.selected === track.id;
    if (!plate.reconstructed && !selected) continue;
    ctx.globalAlpha = selected ? .97 : .66;
    ctx.strokeStyle = colors[track.charge];
    ctx.lineWidth = selected ? 3.1 : 1.4;
    ctx.shadowColor = colors[track.charge];
    ctx.shadowBlur = selected ? 13 : 7;
    ctx.beginPath();
    track.points.forEach((point, i) => i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.font = '13px monospace';
  ctx.fillStyle = '#add5c8';
  for (const mark of plate.marks) {
    ctx.beginPath(); ctx.arc(mark.at.x, mark.at.y, 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff0af'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff0af';
    ctx.fillText(mark.text, Math.min(WIDTH - 150, mark.at.x + 12), Math.max(14, mark.at.y - 10), 140);
  }
  ctx.fillStyle = '#83ac9e';
  ctx.fillText('0', 23, HEIGHT - 18);
  ctx.fillText('100 mm', WIDTH - 88, HEIGHT - 18);
}
