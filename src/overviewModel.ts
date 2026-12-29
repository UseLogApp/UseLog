import {
  computeLimitInfo,
  diffDays,
  eventsWord,
  formatQuantity,
  inLimitUnit,
  mondayKey,
  shiftKey,
  toRow,
  hasAmount,
  type AnalyticsEntry,
  type LimitInfo,
  type Row,
} from './Analytics'
import { limitBase, percentOf, type LimitsMap } from './limits'
import { MASS_GROUP, autoMassUnit, clean, fromMg, groupKey, toBase } from './units'
import { dayKeyOfDate } from './absences'
import { resolveRange, type PeriodState } from './periods'

// Общая аналитика: модель данных, общая для всех подразделов («Все вещества»).
// Вещества и разные единицы не складываются: общие показатели — это события, дни и время.

export type OvSubstance = { id: string; name: string; archived: boolean }
export type OvAbsence = { id: string; date: string; substanceId: string }

// Цвет вещества стабилен: зависит от места в общем списке, а не от фильтра. Оранжевого и красного нет: они заняты лимитами.
const SUB_COLORS = ['100, 160, 130', '110, 145, 190', '165, 130, 195', '80, 175, 185', '205, 125, 170', '165, 175, 90', '130, 130, 210']

export function buildColors(allSubs: OvSubstance[]) {
  const map = new Map<string, string>()
  allSubs.forEach((sub, index) => map.set(sub.id, SUB_COLORS[index % SUB_COLORS.length]))
  return map
}

export type OvCtx = {
  from: string
  to: string
  today: string
  /** Вещества, по которым в периоде есть записи или подтверждения (с учётом фильтра). */
  subs: OvSubstance[]
  allSubs: OvSubstance[]
  /** Все записи вещества (по возрастанию времени), независимо от периода. */
  rowsBySub: Map<string, Row[]>
  /** Подтверждения: вещество → (дата → id). */
  absBySub: Map<string, Map<string, string>>
  limits: LimitsMap
  limInfo: Map<string, LimitInfo>
  /** Вещество → цвет «r, g, b». */
  colors: Map<string, string>
}

export function periodRange(period: PeriodState, today: string, rowsBySub: Map<string, Row[]>, absences: OvAbsence[]) {
  let first = today
  if (period.kind === 'all') {
    rowsBySub.forEach(rows => {
      if (rows.length > 0 && rows[0].day < first) first = rows[0].day
    })
    absences.forEach(item => {
      if (item.date < first) first = item.date
    })
  }
  return resolveRange(period, today, first)
}

export function buildRows(entries: AnalyticsEntry[]) {
  const map = new Map<string, Row[]>()
  for (const entry of entries) {
    const list = map.get(entry.substanceId) ?? []
    list.push(toRow(entry))
    map.set(entry.substanceId, list)
  }
  map.forEach(list => list.sort((a, b) => a.time - b.time))
  return map
}

export function buildAbsMap(absences: OvAbsence[]) {
  const map = new Map<string, Map<string, string>>()
  for (const item of absences) {
    const inner = map.get(item.substanceId) ?? new Map<string, string>()
    inner.set(item.date, item.id)
    map.set(item.substanceId, inner)
  }
  return map
}

export function buildLimInfo(limits: LimitsMap, rowsBySub: Map<string, Row[]>) {
  const map = new Map<string, LimitInfo>()
  for (const [id, lim] of Object.entries(limits)) {
    map.set(id, computeLimitInfo(rowsBySub.get(id) ?? [], lim))
  }
  return map
}

export function rowsInRange(rows: Row[], from: string, to: string) {
  return rows.filter(row => row.day >= from && row.day <= to)
}

export function dayCounts(rows: Row[]) {
  const map = new Map<string, number>()
  rows.forEach(row => map.set(row.day, (map.get(row.day) ?? 0) + 1))
  return map
}

export function daysOf(from: string, to: string) {
  const list: string[] = []
  const span = Math.min(diffDays(from, to), 4000)
  for (let i = 0; i <= span; i += 1) list.push(shiftKey(from, i))
  return list
}

export type MatrixColumn = { key: string; from: string; to: string; /** Час суток (0–23), если колонка — один час. */ hour?: number }

/**
 * Колонки матрицы: часы (если период — один день), дни (до ~2 месяцев) или календарные недели.
 */
export function matrixColumns(from: string, to: string, byDays = false): { columns: MatrixColumn[]; weekly: boolean; hourly: boolean } {
  const span = diffDays(from, to) + 1
  if (span <= 1 && !byDays) {
    return {
      columns: Array.from({ length: 24 }, (_, hour) => ({ key: `${from}|${hour}`, from, to: from, hour })),
      weekly: false,
      hourly: true,
    }
  }
  if (span <= 62) {
    return { columns: daysOf(from, to).map(day => ({ key: day, from: day, to: day })), weekly: false, hourly: false }
  }
  const columns: MatrixColumn[] = []
  for (let monday = mondayKey(from); monday <= to; monday = shiftKey(monday, 7)) {
    columns.push({ key: monday, from: monday < from ? from : monday, to: shiftKey(monday, 6) > to ? to : shiftKey(monday, 6) })
  }
  return { columns, weekly: true, hourly: false }
}

/** События вещества, попавшие в колонку матрицы (день, неделя или час). */
export function rowsInColumn(rows: Row[], col: MatrixColumn) {
  const inDays = rowsInRange(rows, col.from, col.to)
  return col.hour === undefined ? inDays : inDays.filter(row => !row.isDay && new Date(row.time).getHours() === col.hour)
}

/** Есть ли в периоде итоги за день: тогда один день нельзя разложить по часам. */
export function hasDayTotals(ctx: Pick<OvCtx, 'subs' | 'rowsBySub' | 'from' | 'to'>) {
  return ctx.subs.some(sub => (ctx.rowsBySub.get(sub.id) ?? []).some(row => row.isDay && row.day >= ctx.from && row.day <= ctx.to))
}

export function eventLine(row: Row, time: string) {
  const e = row.entry
  const amount = hasAmount(e)
    ? `${e.approximate ? '≈ ' : ''}${formatQuantity(e.amount as number)} ${e.unit}`
    : 'количество неизвестно'
  return `${time} — ${amount}`
}

/** Сумма известных количеств вещества по группам единиц (масса вместе), без смешивания разных единиц. */
export function quantityText(rows: Row[]): string {
  const groups = new Map<string, { total: number; approx: boolean }>()
  let unknown = 0
  for (const row of rows) {
    if (!hasAmount(row.entry)) {
      unknown += 1
      continue
    }
    const key = groupKey(row.entry.unit)
    const g = groups.get(key) ?? { total: 0, approx: false }
    g.total = clean(g.total + toBase(row.entry.amount as number, row.entry.unit))
    if (row.entry.approximate) g.approx = true
    groups.set(key, g)
  }
  const parts = [...groups.entries()].map(([key, g]) => {
    if (key === MASS_GROUP) {
      const unit = autoMassUnit(g.total)
      return `${g.approx ? '≈ ' : ''}${formatQuantity(fromMg(g.total, unit))} ${unit}`
    }
    return `${g.approx ? '≈ ' : ''}${formatQuantity(g.total)} ${key}`
  })
  let text = parts.join(' · ')
  if (unknown > 0) text += `${text ? ' ' : ''}(+${unknown} без количества)`
  return text || '—'
}

export type LimitHit = { type: 'event' | 'day' | 'week'; sortKey: string; state: 'near' | 'over'; text: string }

/** Срабатывания лимитов вещества в периоде. Суммы считаются по всему журналу, период только отбирает даты. */
export function limitHits(
  sub: OvSubstance,
  ctx: Pick<OvCtx, 'from' | 'to' | 'limits' | 'limInfo' | 'rowsBySub'>,
  fmtDay: (key: string) => string,
  fmtTime: (ms: number) => string,
): LimitHit[] {
  const lim = ctx.limits[sub.id]
  const info = ctx.limInfo.get(sub.id)
  if (!lim || !info) return []
  const hits: LimitHit[] = []
  if (lim.event) {
    for (const row of ctx.rowsBySub.get(sub.id) ?? []) {
      if (row.day < ctx.from || row.day > ctx.to) continue
      const state = info.eventState.get(row.entry.id)
      if (state && state !== 'normal') {
        hits.push({
          type: 'event',
          sortKey: String(row.time).padStart(15, '0'),
          state,
          text: `${fmtDay(row.day)}, ${fmtTime(row.time)} — ${row.entry.approximate ? '≈ ' : ''}${formatQuantity(row.entry.amount as number)} ${row.entry.unit} (лимит ${formatQuantity(lim.event.value)} ${lim.event.unit})`,
        })
      }
    }
  }
  if (lim.day) {
    info.dayState.forEach((state, day) => {
      if (state === 'normal' || day < ctx.from || day > ctx.to) return
      const total = info.dayTotal.get(day) as number
      hits.push({
        type: 'day',
        sortKey: day,
        state,
        text: `${fmtDay(day)}: ${percentOf(total, limitBase(lim.day!))}% — ${info.dayApprox.has(day) ? '≈ ' : ''}${formatQuantity(inLimitUnit(total, lim.day!))} из ${formatQuantity(lim.day!.value)} ${lim.day!.unit}`,
      })
    })
  }
  if (lim.week) {
    info.weekState.forEach((state, monday) => {
      const sunday = shiftKey(monday, 6)
      if (state === 'normal' || sunday < ctx.from || monday > ctx.to) return
      const total = info.weekTotal.get(monday) as number
      hits.push({
        type: 'week',
        sortKey: monday,
        state,
        text: `${fmtDay(monday)} – ${fmtDay(sunday)}: ${percentOf(total, limitBase(lim.week!))}% — ${info.weekApprox.has(monday) ? '≈ ' : ''}${formatQuantity(inLimitUnit(total, lim.week!))} из ${formatQuantity(lim.week!.value)} ${lim.week!.unit}`,
      })
    })
  }
  return hits.sort((a, b) => (a.sortKey < b.sortKey ? 1 : -1))
}

export { eventsWord, dayKeyOfDate }
