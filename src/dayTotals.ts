// Два способа записать количество:
//  • приём — отдельное событие с фактическим временем;
//  • итог за день — общее количество вещества за календарный день, без времени и числа приёмов.
// Правило: если по веществу внесён итог за день, других записей этого вещества на этот день нет.

import { clean, compatible, fromMg, isMassUnit, toBase } from './units'

export type EntryKind = 'day'

export type DayAware = { kind?: EntryKind; takenAt: string }

export function isDayTotal(entry: { kind?: EntryKind }): boolean {
  return entry.kind === 'day'
}

export function localDayOf(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** У итога за день времени нет; для сортировки и расчётов по дням хранится местный полдень этой даты. */
export function dayTotalTakenAt(day: string): string {
  return new Date(`${day}T12:00`).toISOString()
}

/** Записи того же вещества за тот же день, несовместимые с новой записью. */
export function dayClashes<T extends DayAware & { id: string; substanceId: string }>(
  entries: T[],
  candidate: { id?: string; substanceId: string; day: string; isDay: boolean },
): T[] {
  return entries.filter(entry =>
    entry.id !== candidate.id &&
    entry.substanceId === candidate.substanceId &&
    (candidate.isDay || isDayTotal(entry)) &&
    localDayOf(entry.takenAt) === candidate.day,
  )
}

/** Сумма двух количеств в единице первого; null, если единицы несовместимы. */
export function addAmounts(a: number, aUnit: string, b: number, bUnit: string): number | null {
  if (!compatible(aUnit, bUnit)) return null
  const sum = clean(toBase(a, aUnit) + toBase(b, bUnit))
  return isMassUnit(aUnit) ? fromMg(sum, aUnit) : sum
}
