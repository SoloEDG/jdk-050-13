/**
 * 合成源验证：发射分配、边界归属、总强度不变、检出偏差对照、可复演性。
 * 由 scripts/verify.mjs 打包执行。
 */
import { emitParticles } from '../src/features/source/lib/emit';
import { apportion, allocateCapped, batchSeed, normalizeWindows, planSource, windowAt } from '../src/features/source/lib/schedule';
import { compareDetection, DETECT_MIN } from '../src/features/source/lib/bias';
import { observe, observeDetailed } from '../src/features/imaging/lib/observe';
import { simulate } from '../src/features/field/lib/simulate';
import { ENERGY_BINS, initialSource, initialSpectrum } from '../src/features/source/model/species';
import { initialField } from '../src/features/field/model/field';
import { initialDetector } from '../src/features/imaging/model/detector';
import { makeTrial } from '../src/features/records/model/trials';
import { validateTrial } from '../src/features/records/lib/validate';
import type { Particle, SourceConfig, SpectrumConfig } from '../src/shared/types';

declare const process: { exit(code: number): never };

let passed = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail = '') {
  if (condition) { passed++; }
  else { failures.push(detail ? `${name}（${detail}）` : name); }
}
function eq(a: unknown, b: unknown) { return JSON.stringify(a) === JSON.stringify(b); }
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const source: SourceConfig = { ...initialSource, spectrum: initialSpectrum() };
const spectrum = source.spectrum as SpectrumConfig;

// ── 1. 整数分摊 ─────────────────────────────────────────────
{
  const a = apportion(12, [1.75, 1.75, 1.75, 1.75]);
  check('apportion 总和守恒', sum(a) === 12 && eq(a, [3, 3, 3, 3]));
  const b = apportion(10, [1, 2, 2]);
  check('apportion 加权取整', sum(b) === 10 && eq(b, [2, 4, 4]));
  check('apportion 零权重均分', eq(apportion(5, [0, 0]), [3, 2]) || eq(apportion(5, [0, 0]), [2, 3]));
  check('apportion 零总数', eq(apportion(0, [1, 1]), [0, 0]));
  check('apportion 确定性', eq(apportion(23, [7, 3, 11, 5]), apportion(23, [7, 3, 11, 5])));
}

// ── 2. 上限分配 ─────────────────────────────────────────────
{
  const free = allocateCapped(5, [50, 30, 20], [null, null, null]);
  check('无上限等于比例分摊', eq(free.counts, apportion(5, [50, 30, 20])) && free.overflow === 0);
  const capped = allocateCapped(3, [15, 25, 60], [null, null, 1]);
  check('上限钉住并重分', eq(capped.counts, [1, 1, 1]) && eq(capped.cappedBins, [2]) && capped.overflow === 0,
    JSON.stringify(capped));
  const zero = allocateCapped(4, [1, 1, 1], [0, null, null]);
  check('零上限档为空', zero.counts[0] === 0 && sum(zero.counts) === 4 && zero.overflow === 0);
  const short = allocateCapped(5, [1, 1, 1], [1, 0, 2]);
  check('上限不可行仍保总量', sum(short.counts) === 5 && short.overflow === 2, JSON.stringify(short));
  check('越限量 = 配额 − 上限和', short.overflow === 5 - 3);
}

// ── 3. 计划：配额、总量、冲突 ────────────────────────────────
{
  const plan = planSource(source);
  check('配额总和 = 发射数量', sum(plan.batches.map(b => b.quota)) === source.count);
  check('默认四窗配额均分', eq(plan.batches.map(b => b.quota), [3, 3, 3, 3]));
  check('窗内计数和 = 配额', plan.batches.every(b => sum(b.counts) === b.quota));
  check('合计 = 各窗之和', eq(plan.totals, [5, 4, 3]), plan.totals.join('/'));
  check('目标归一到总数', sum(plan.targetTotals) === source.count && eq(plan.targetTotals, [4, 4, 4]));
  check('W2 高能上限生效', plan.batches[1].cappedBins.includes(2) && plan.batches[1].counts[2] === 1);
  check('软冲突：目标未达成', plan.conflicts.some(c => c.kind === 'target-mismatch'));
  check('无硬冲突', !plan.conflicts.some(c => c.kind !== 'target-mismatch'));

  const uneven: SourceConfig = { ...source, count: 10, spectrum: { windows: [
    { start: 0, end: 1, ratios: [1, 1, 1], caps: [null, null, null] },
    { start: 1, end: 7, ratios: [1, 1, 1], caps: [null, null, null] },
  ], target: [34, 33, 33] } };
  const uplan = planSource(uneven);
  check('配额随窗长比例', eq(uplan.batches.map(b => b.quota), [1, 9]) || eq(uplan.batches.map(b => b.quota), [2, 8]),
    uplan.batches.map(b => b.quota).join('/'));
  check('强度近似恒定', Math.abs(uplan.batches[0].quota / 1 - uplan.batches[1].quota / 6) <= 1);

  const blocked: SourceConfig = { ...source, spectrum: { windows: [
    { start: 0, end: 3.5, ratios: [1, 1, 1], caps: [1, 0, 1] },
    { start: 3.5, end: 7, ratios: [1, 1, 1], caps: [null, null, null] },
  ], target: [34, 33, 33] } };
  const bplan = planSource(blocked);
  check('上限低于配额报 cap-shortfall', bplan.conflicts.some(c => c.kind === 'cap-shortfall' && eq(c.windows, [0])));
  check('不可行时总量仍守恒', sum(bplan.totals) === blocked.count);

  const unreachable: SourceConfig = { ...source, spectrum: {
    windows: spectrum.windows.map(w => ({ ...w, caps: [null, null, 1] as (number | null)[] })),
    target: [5, 5, 90] } };
  const nplan = planSource(unreachable);
  const hard = nplan.conflicts.find(c => c.kind === 'target-unreachable');
  check('目标不可达报冲突并标明相位组', !!hard && eq(hard.windows, [0, 1, 2, 3]) && eq(hard.bins, [2]),
    JSON.stringify(nplan.conflicts));
}

// ── 4. 发射：边界归属与总量不变 ──────────────────────────────
{
  const windows = normalizeWindows(spectrum);
  const plan = planSource(source);
  const particles = emitParticles(source);
  check('粒子总数 = 发射数量', particles.length === source.count);
  check('每批计数与计划一致', plan.batches.every(batch =>
    particles.filter(p => p.batch === batch.index).length === batch.quota &&
    batch.counts.every((n, bin) => particles.filter(p => p.batch === batch.index && p.bin === bin).length === n)));
  check('发射时刻落在本窗半开区间', particles.every(p => {
    const w = windows[p.batch as number];
    return p.emitted >= w.start && p.emitted < w.end;
  }));
  check('边界粒子只属于一个窗', particles.every(p => windowAt(windows, p.emitted) === p.batch));
  check('窗边界归属下一窗', windows.slice(1).every((w, i) => windowAt(windows, w.start) === i + 1));
  check('周期外无窗', windowAt(windows, -0.1) === -1 && windowAt(windows, 7.5) === -1);

  const edited: SourceConfig = { ...source, spectrum: { ...spectrum,
    windows: spectrum.windows.map((w, i) => i === 2 ? { ...w, ratios: [90, 5, 5] } : w) } };
  check('改比例不动总发射次数', emitParticles(edited).length === source.count);
  check('改比例不动各窗配额', eq(planSource(edited).batches.map(b => b.quota), plan.batches.map(b => b.quota)));

  const cappedAll: SourceConfig = { ...source, spectrum: { ...spectrum,
    windows: spectrum.windows.map(w => ({ ...w, caps: [0, 0, 0] as (number | null)[] })) } };
  check('全零上限仍保总强度', emitParticles(cappedAll).length === source.count);
}

// ── 5. 可复演性 ─────────────────────────────────────────────
{
  const a = emitParticles(source);
  const b = emitParticles(source);
  check('同工况两次发射完全一致', eq(a, b));
  const reseeded = emitParticles({ ...source, seed: source.seed + 1 });
  check('换种子分配不变', eq(planSource({ ...source, seed: source.seed + 1 }).batches.map(x => x.counts),
    planSource(source).batches.map(x => x.counts)));
  check('换种子抖动改变', !eq(a.map(p => p.momentum), reseeded.map(p => p.momentum)));
  const edited: SourceConfig = { ...source, spectrum: { ...spectrum,
    windows: spectrum.windows.map((w, i) => i === 2 ? { ...w, ratios: [90, 5, 5] } : w) } };
  const pa = emitParticles(source);
  const pb = emitParticles(edited);
  check('他窗改动不影响本批抖动', [0, 1, 3].every(batch =>
    eq(pa.filter(p => p.batch === batch), pb.filter(p => p.batch === batch))));
  check('批次种子互不相同', new Set([0, 1, 2, 3].map(i => batchSeed(source.seed, i))).size === 4);
}

// ── 6. 旧模式回归 ───────────────────────────────────────────
{
  const legacy = emitParticles(initialSource);
  let state = initialSource.seed >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x100000000; };
  const mix = ['electron', 'positron', 'alpha', 'electron', 'positron'];
  const expected = Array.from({ length: initialSource.count }, (_, id) => {
    const species = initialSource.mode === 'mixed' ? mix[id % mix.length] : initialSource.mode;
    const position = { x: 100 + random() * 31, y: 190 + random() * 284 };
    const angle = (random() - 0.5) * initialSource.spread * Math.PI / 90;
    const momentum = initialSource.energy * (0.75 + random() * 0.7) * (species === 'alpha' ? 3.1 : 1);
    return { id, species, position, angle, momentum, emitted: id * 0.21 + random() * 0.1 };
  });
  check('无谱配置保持旧行为', eq(legacy, expected as Particle[]));
}

// ── 7. 观测与检出映射 ────────────────────────────────────────
{
  const particles = emitParticles(source);
  const trajectories = simulate(particles, initialField);
  const detail = observeDetailed(trajectories, initialDetector, source.seed);
  check('samples 与轨迹一一对应', detail.samples.length === trajectories.length);
  check('observe 包装输出一致', eq(observe(trajectories, initialDetector, source.seed), detail.hits));
  check('采样数不超轨迹点数', detail.samples.every((n, i) => n <= Math.ceil(trajectories[i].points.length / 3)));
  check('观测确定性', eq(detail, observeDetailed(trajectories, initialDetector, source.seed)));
}

// ── 8. 检出偏差对照 ─────────────────────────────────────────
{
  const plan = planSource(source);
  const particles = emitParticles(source);
  const trajectories = simulate(particles, initialField);
  const { samples } = observeDetailed(trajectories, initialDetector, source.seed);
  const report = compareDetection(plan, particles, trajectories, samples);
  check('对照表发射数 = 计划数', report.batches.every(batch =>
    batch.bins.every(row => row.emitted === plan.batches[batch.index].counts[row.bin])));
  check('对照表轨迹数 = 配额', report.batches.every(batch => batch.tracked === batch.quota));
  check('合计行发射 = 粒子总数', sum(report.totals.map(r => r.emitted)) === particles.length);
  check('反调演示配额总和守恒', Math.abs(sum(report.batches.map(b => b.naiveQuota)) - source.count) < 1e-9);
  check('强度漂移非负', report.maxRateDrift >= 0);

  // 合成检出：让被限档效率最高，验证"最易检出档被限"标记
  const synthetic = particles.map(p => (p.bin === 2 ? DETECT_MIN + 3 : 0));
  const sreport = compareDetection(plan, particles, trajectories, synthetic);
  check('最易检出档被限标记', sreport.batches[1].cappedMostDetectable === true);
  check('未被限窗不误报', sreport.batches[0].cappedMostDetectable === false);
  check('高能档效率为 1', sreport.totals[2].efficiency === 1);
  check('高能档放大率 > 1', (sreport.totals[2].lift ?? 0) > 1);
  check('反调将造成强度漂移', sreport.maxRateDrift > 0.1, sreport.maxRateDrift.toFixed(3));

  // 均匀检出 → 漂移为 0
  const flat = compareDetection(plan, particles, trajectories, particles.map(() => DETECT_MIN));
  check('均匀检出无漂移', flat.maxRateDrift < 1e-9);
  check('并列最易检出同样标记被限', flat.batches[1].cappedMostDetectable === true &&
    flat.batches[0].cappedMostDetectable === false);
}

// ── 9. 工况保存与复演 ───────────────────────────────────────
{
  const trial = makeTrial('验证工况', { source, field: initialField, detector: initialDetector }, 2.5, [], 3);
  const restored = JSON.parse(JSON.stringify(trial)) as unknown;
  check('含能谱工况通过校验', validateTrial(restored));
  if (validateTrial(restored)) {
    check('复演分配一致', eq(planSource(restored.experiment.source), planSource(source)));
    check('复演粒子一致', eq(emitParticles(restored.experiment.source), emitParticles(source)));
  }
  const broken = JSON.parse(JSON.stringify(trial)) as { experiment: { source: { spectrum?: unknown } } };
  broken.experiment.source.spectrum = { windows: [{ start: 0, end: 1, ratios: [1, 1], caps: [null] }], target: [1, 1, 1] };
  check('非法能谱被拒绝', !validateTrial(JSON.parse(JSON.stringify(broken))));
  const legacyTrial = makeTrial('旧工况', { source: initialSource, field: initialField, detector: initialDetector }, 1, [], 0);
  check('旧工况向后兼容', validateTrial(JSON.parse(JSON.stringify(legacyTrial))));
}

// ── 汇总 ───────────────────────────────────────────────────
console.log(`能档：${ENERGY_BINS.map(b => b.label).join(' / ')}`);
if (failures.length > 0) {
  console.error(`✗ ${failures.length} 项失败：`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`✓ 全部 ${passed} 项断言通过`);
