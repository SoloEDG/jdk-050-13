import type { Trial } from '../../../shared/types';
import { validateTrial } from './validate';

export async function importTrial(file: File): Promise<Trial> {
  if (file.size > 512 * 1024) throw new Error('记录文件超过 512 KB');
  let record: unknown;
  try {
    record = JSON.parse(await file.text());
  } catch {
    throw new Error('无法读取实验记录');
  }
  if (!validateTrial(record)) throw new Error('实验记录格式不受支持');
  return record;
}

export function downloadTrial(trial: Trial) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(trial, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'cloud-chamber-' + trial.id + '.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
