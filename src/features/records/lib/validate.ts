import { DURATION, HEIGHT, WIDTH } from '../../../shared/geometry';
import type { Trial } from '../../../shared/types';

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}
function short(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function binTriple(value: unknown, max: number): boolean {
  return Array.isArray(value) && value.length === 3 && value.every(item => between(item, 0, max));
}
function spectrumValid(raw: unknown): boolean {
  if (!object(raw) || !binTriple(raw.target, 100) ||
      !Array.isArray(raw.windows) || raw.windows.length < 1 || raw.windows.length > 8) return false;
  return raw.windows.every((w: unknown) => object(w) &&
    between(w.start, 0, DURATION) && between(w.end, 0, DURATION) && w.end > w.start &&
    binTriple(w.ratios, 100) &&
    Array.isArray(w.caps) && w.caps.length === 3 &&
    (w.caps as unknown[]).every(cap => cap === null || (Number.isInteger(cap) && between(cap, 0, 999))));
}

export function validateTrial(raw: unknown): raw is Trial {
  if (!object(raw) || raw.version !== 1 || !short(raw.id, 100) || !short(raw.title, 80) ||
      !short(raw.created, 80) || !Number.isFinite(Date.parse(raw.created)) || !between(raw.time, 0, DURATION) ||
      !between(raw.count, 0, 10000) || !Number.isInteger(raw.count) || !object(raw.experiment)) return false;
  const { source, field, detector } = raw.experiment;
  if (!object(source) || !['mixed', 'alpha', 'electron', 'positron'].includes(String(source.mode)) ||
      !between(source.count, 1, 24) || !Number.isInteger(source.count) || !between(source.energy, .45, 2.1) ||
      !between(source.spread, 0, 75) || !between(source.seed, 0, 999999) || !Number.isInteger(source.seed)) return false;
  if (source.spectrum !== undefined && !spectrumValid(source.spectrum)) return false;
  if (!object(field) || !['uniform', 'split', 'off'].includes(String(field.layout)) ||
      !between(field.strength, -1.5, 1.5) || !between(field.split, .2, .8)) return false;
  if (!object(detector) || !between(detector.threshold, .05, .94) || !between(detector.resolution, 4, 36) ||
      !Number.isInteger(detector.resolution) || !between(detector.exposure, .4, 7)) return false;
  return Array.isArray(raw.marks) && raw.marks.length <= 100 && raw.marks.every(mark => object(mark) &&
    short(mark.id, 100) && short(mark.hitKey, 60) && short(mark.configKey, 200) && short(mark.text, 100) &&
    between(mark.time, 0, DURATION) && object(mark.at) && between(mark.at.x, 0, WIDTH) && between(mark.at.y, 0, HEIGHT));
}
