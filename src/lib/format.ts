export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}
