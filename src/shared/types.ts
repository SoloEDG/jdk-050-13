export type Species = 'electron' | 'positron' | 'alpha';
export type SourceMode = Species | 'mixed';
export type FieldLayout = 'uniform' | 'split' | 'off';
export type Charge = 'negative' | 'positive' | 'unclear';

export interface Point { x: number; y: number }
export interface EnergyBin { label: string; momentum: number }
export interface PhaseWindow {
  start: number; end: number;
  ratios: number[];
  caps: (number | null)[];
}
export interface SpectrumConfig { windows: PhaseWindow[]; target: number[] }
export interface SourceConfig { mode: SourceMode; count: number; energy: number; spread: number; seed: number; spectrum?: SpectrumConfig }
export interface FieldConfig { layout: FieldLayout; strength: number; split: number }
export interface DetectorConfig { threshold: number; resolution: number; exposure: number }
export interface Experiment { source: SourceConfig; field: FieldConfig; detector: DetectorConfig }
export interface Particle {
  id: number; species: Species; position: Point; angle: number; momentum: number; emitted: number;
  batch?: number; bin?: number
}
export interface TrackPoint extends Point { time: number; signal: number }
export interface Trajectory { particle: Particle; points: TrackPoint[] }
export interface Hit extends TrackPoint { key: string; merged: number }
export interface Detection {
  id: string; points: Hit[]; charge: Charge; confidence: number; radius: number | null; merged: number
}
export interface Mark { id: string; hitKey: string; at: Point; time: number; text: string; configKey: string }
export interface Trial { version: 1; id: string; title: string; created: string; experiment: Experiment; time: number; marks: Mark[]; count: number }
