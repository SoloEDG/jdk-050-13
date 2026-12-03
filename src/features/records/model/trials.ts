import type { Experiment, Mark, Trial } from '../../../shared/types';
import { validateTrial } from '../lib/validate';

const key = 'cloud-chamber-jdk-020:v1';

export function makeTrial(title: string, experiment: Experiment, time: number, marks: Mark[], count: number): Trial {
  return { version: 1, id: crypto.randomUUID(), title, created: new Date().toISOString(), experiment: structuredClone(experiment), time, marks: structuredClone(marks), count };
}

export function readTrials(): { trials: Trial[]; message: string } {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(data)) return { trials: [], message: '本地记录格式无效' };
    const trials = data.filter(validateTrial).slice(0, 15);
    return { trials, message: trials.length === data.length ? '' : '部分本地记录无法读取' };
  } catch {
    return { trials: [], message: '无法读取本地记录' };
  }
}

export function writeTrials(trials: Trial[]) {
  localStorage.setItem(key, JSON.stringify(trials));
}
