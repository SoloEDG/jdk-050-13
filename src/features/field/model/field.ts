import type { FieldConfig } from '../../../shared/types';
import { WIDTH } from '../../../shared/geometry';

export const initialField: FieldConfig = { layout: 'uniform', strength: 0.72, split: 0.56 };

export function fieldAt(x: number, field: FieldConfig): number {
  if (field.layout === 'off') return 0;
  return field.layout === 'split' && x >= WIDTH * field.split ? -field.strength : field.strength;
}
