export function fixed(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function seconds(value: number): string {
  return value.toFixed(2).padStart(5, '0');
}
