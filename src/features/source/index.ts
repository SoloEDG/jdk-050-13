export { SourcePanel } from './ui/SourcePanel';
export { SpectrumPanel } from './ui/SpectrumPanel';
export { BiasPanel } from './ui/BiasPanel';
export { emitParticles } from './lib/emit';
export { planSource, batchSeed, windowAt, apportion, allocateCapped } from './lib/schedule';
export type { BatchPlan, SourceConflict, SourcePlan } from './lib/schedule';
export { compareDetection, DETECT_MIN } from './lib/bias';
export type { BiasReport } from './lib/bias';
export { ENERGY_BINS, initialSource, initialSpectrum, particleInfo } from './model/species';
