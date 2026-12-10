// Общая модель периода для аналитики («По веществу» и «Все вещества»).
// Даты хранятся как ключи «ГГГГ-ММ-ДД» по времени устройства.

export type PeriodKind = 'today' | 7 | 30 | 90 | 'all' | 'custom'

export type PeriodState = {
  kind: PeriodKind
  /** Начало и конец «своего» периода. Хранятся всегда, чтобы выбор не терялся при переключении кнопок. */
  from: string
  to: string
}

export const PERIOD_OPTIONS: Array<{ kind: PeriodKind; label: string }> = [
  { kind: 'today', label: 'Сегодня' },
  { kind: 7, label: '7 дн.' },
  { kind: 30, label: '30 дн.' },
  { kind: 90, label: '90 дн.' },
  { kind: 'all', label: 'Всё время' },
  { kind: 'custom', label: 'Свой период' },
]

const pad = (value: number) => String(value).padStart(2, '0')

function keyOf(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function toDate(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function shift(key: string, days: number) {
  const date = toDate(key)
  return keyOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days))
}

function span(from: string, to: string) {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86400000)
}

export function initialPeriod(kind: PeriodKind, today: string): PeriodState {
  return { kind, from: shift(today, -29), to: today }
}

export type ResolvedRange = { from: string; to: string }

/**
 * Границы периода. Для «Всё время» нужны первый день журнала (`first`) и, если есть записи «из будущего», последний (`last`).
 */
export function resolveRange(state: PeriodState, today: string, first?: string, last?: string): ResolvedRange {
  switch (state.kind) {
    case 'today':
      return { from: today, to: today }
    case 'all': {
      const from = first && first < today ? first : today
      const to = last && last > today ? last : today
      return { from, to }
    }
    case 'custom': {
      const from = state.from <= state.to ? state.from : state.to
      const to = state.from <= state.to ? state.to : state.from
      return { from, to }
    }
    default:
      return { from: shift(today, -(state.kind - 1)), to: today }
  }
}

/** Предыдущий период такой же длины, который заканчивается накануне начала текущего. */
export function previousRange(from: string, to: string): ResolvedRange {
  const length = span(from, to) + 1
  return { from: shift(from, -length), to: shift(from, -1) }
}

/** Число дней в периоде (включительно). */
export function rangeLength(from: string, to: string) {
  return span(from, to) + 1
}
