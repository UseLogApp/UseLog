import { useMemo, useState } from 'react'
import { dayShort, plural, type AnalyticsEntry } from './Analytics'
import { dayKeyOfDate } from './absences'
import type { LimitsMap } from './limits'
import OvCompare from './OvCompare'
import PeriodPicker from './PeriodPicker'
import { initialPeriod, rangeLength, type PeriodState } from './periods'
import OvLimits from './OvLimits'
import OvMatrix from './OvMatrix'
import OvSummary from './OvSummary'
import OvTimeline from './OvTimeline'
import {
  buildAbsMap,
  buildColors,
  buildLimInfo,
  buildRows,
  periodRange,
  type OvAbsence,
  type OvCtx,
  type OvSubstance,
} from './overviewModel'

type Section = 'matrix' | 'timeline' | 'limits' | 'compare'

const SECTIONS: Array<{ value: Section; label: string }> = [
  { value: 'matrix', label: 'Матрица' },
  { value: 'timeline', label: 'Лента' },
  { value: 'limits', label: 'Лимиты' },
  { value: 'compare', label: 'Сравнение' },
]

export default function Overview({
  substances,
  entries,
  absences,
  limits,
}: {
  substances: OvSubstance[]
  entries: AnalyticsEntry[]
  absences: OvAbsence[]
  limits: LimitsMap
}) {
  const today = dayKeyOfDate(new Date())
  const [period, setPeriod] = useState<PeriodState>(() => initialPeriod(30, dayKeyOfDate(new Date())))
  const [section, setSection] = useState<Section>('matrix')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [summaryOpen, setSummaryOpen] = useState(false)

  const rowsBySub = useMemo(() => buildRows(entries), [entries])
  const absBySub = useMemo(() => buildAbsMap(absences), [absences])
  const limInfo = useMemo(() => buildLimInfo(limits, rowsBySub), [limits, rowsBySub])
  const { from, to } = useMemo(() => periodRange(period, today, rowsBySub, absences), [period, today, rowsBySub, absences])

  const candidates = useMemo(() => {
    const last = (id: string) => {
      const rows = rowsBySub.get(id) ?? []
      return rows.length > 0 ? rows[rows.length - 1].time : 0
    }
    return substances
      .filter(sub => {
        const rows = rowsBySub.get(sub.id) ?? []
        const hasRows = rows.some(row => row.day >= from && row.day <= to)
        const hasAbs = [...(absBySub.get(sub.id)?.keys() ?? [])].some(d => d >= from && d <= to)
        return hasRows || hasAbs
      })
      .sort((a, b) => last(b.id) - last(a.id))
  }, [substances, rowsBySub, absBySub, from, to])

  const ctx: OvCtx = {
    from,
    to,
    today,
    subs: candidates.filter(sub => !hidden.has(sub.id)),
    allSubs: substances,
    rowsBySub,
    absBySub,
    limits,
    limInfo,
    colors: buildColors(substances),
  }

  const periodCaption = period.kind === 'today'
    ? `Сегодня · ${dayShort(from, true)}`
    : from === to
      ? dayShort(from, true)
      : `${dayShort(from, true)} – ${dayShort(to, true)} · ${rangeLength(from, to)} ${plural(rangeLength(from, to), 'день', 'дня', 'дней')}`

  if (entries.length === 0 && absences.length === 0) {
    return <p className="muted small">Пока нет данных. Общая аналитика появится после первых записей.</p>
  }

  return (
    <div className="ov-root">
      <section className="panel analytics-controls">
        <PeriodPicker value={period} onChange={setPeriod} idPrefix="ov-period" />
        <div className="period-caption">{periodCaption}</div>

        {candidates.length > 1 && (
          <>
            <div className="control-label control-label-gap">ВЕЩЕСТВА</div>
            <div className="chip-row" role="group" aria-label="Вещества">
              {candidates.map(sub => (
                <button type="button" key={sub.id} aria-pressed={!hidden.has(sub.id)}
                  className={`chip${hidden.has(sub.id) ? '' : ' active'}`}
                  onClick={() => setHidden(prev => {
                    const next = new Set(prev)
                    if (next.has(sub.id)) next.delete(sub.id)
                    else next.add(sub.id)
                    return next
                  })}>
                  {sub.name}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <div className="chip-row ov-sections" role="tablist" aria-label="Разделы общей аналитики">
        {SECTIONS.map(item => (
          <button type="button" role="tab" aria-selected={section === item.value} key={item.value}
            className={`chip${section === item.value ? ' active' : ''}`} onClick={() => setSection(item.value)}>
            {item.label}
          </button>
        ))}
        <button type="button" className="chip" onClick={() => setSummaryOpen(true)}>Сводка ⤓</button>
      </div>

      <section className="panel">
        {section === 'matrix' && <OvMatrix ctx={ctx} />}
        {section === 'timeline' && <OvTimeline key={`${from}|${to}`} ctx={ctx} />}
        {section === 'limits' && <OvLimits ctx={ctx} />}
        {section === 'compare' && <OvCompare ctx={ctx} />}
      </section>

      {summaryOpen && <OvSummary ctx={ctx} onClose={() => setSummaryOpen(false)} />}
    </div>
  )
}
