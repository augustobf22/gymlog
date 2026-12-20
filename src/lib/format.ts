export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

/** "hoje", "ontem", "há 3 dias"... Compara datas do calendário local, não horas corridas. */
export function relativeDay(iso: string, nowMs: number): string {
  const startOfDay = (ms: number) => {
    const date = new Date(ms)
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  }
  const days = Math.round((startOfDay(nowMs) - startOfDay(new Date(iso).getTime())) / 86_400_000)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  return `há ${days} dias`
}

/** 83 → "01:23". */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  return `${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}
