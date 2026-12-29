import { useMemo, useState } from 'react'
import { dayShort, diffDays, eventsWord, keyToDate, shiftKey, timeOf } from './Analytics'
import { formatTime } from './settings'
import OvSheet, { type OvSheetData } from './OvSheet'
import { eventLine, type OvCtx } from './overviewModel'

type Scale = number
const BASE_SCALES: Array<{ value: Scale; label: string }> = [
  { value: 1, label: 'Сутки' },
  { value: 7, label: '7 дней' },
  { value: 30, label: '30 дней' },
]
// Окно ленты не длиннее 92 дней: иначе точки сливаются.
const MAX_PERIOD_SCALE = 92
const NEAR = 'rgb(232, 160, 64)'
const OVER = 'rgb(214, 84, 84)'

export default function OvTimeline({ ctx }: { ctx: OvCtx }) {
  // Компонент пересоздаётся при смене периода, поэтому начальное окно ленты подстраивается под период:
  // один день — сутки, короткий период — ровно период, длинный — последние 30 дней периода.
  const periodDays = diffDays(ctx.from, ctx.to) + 1
  const periodScale = periodDays <= 1 ? 1 : periodDays <= MAX_PERIOD_SCALE ? periodDays : 30
  const [scale, setScale] = useState<Scale>(periodScale)
  const [endDay, setEndDay] = useState(ctx.to < ctx.today ? ctx.to : ctx.today)
  const [sheet, setSheet] = useState<OvSheetData | null>(null)
  const [nowTime] = useState(() => Date.now())

  const startDay = shiftKey(endDay, -(scale - 1))
  const t0 = keyToDate(startDay).getTime()
  const t1 = keyToDate(shiftKey(endDay, 1)).getTime()

  const W = 400
  const PL = 70
  const PR = 12
  const PT = 22
  const ROW = 30
  const H = PT + ctx.subs.length * ROW + 8
  const plotW = W - PL - PR
  const x = (time: number) => PL + ((time - t0) / (t1 - t0)) * plotW

  const model = useMemo(() => {
    return ctx.subs.map(sub => {
      const info = ctx.limInfo.get(sub.id)
      const inWindow = (ctx.rowsBySub.get(sub.id) ?? []).filter(row => !row.isDay && row.day >= startDay && row.day <= endDay)
      // Близкие точки объединяются, чтобы не накладываться.
      const clusters: Array<{ x: number; rows: typeof inWindow; state: 'normal' | 'near' | 'over' }> = []
      for (const row of inWindow) {
        const px = x(row.time)
        const state = info?.eventState.get(row.entry.id) ?? 'normal'
        const last = clusters[clusters.length - 1]
        if (last && px - last.x < 7) {
          last.rows.push(row)
          if (state === 'over' || (state === 'near' && last.state === 'normal')) last.state = state
        } else {
          clusters.push({ x: px, rows: [row], state })
        }
      }
      const totals = (ctx.rowsBySub.get(sub.id) ?? []).filter(row => row.isDay && row.day >= startDay && row.day <= endDay)
      return { sub, clusters, totals }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, t0, t1])

  const ticks: Array<{ at: number; label: string }> = []
  if (scale === 1) {
    for (let h = 0; h <= 24; h += 3) ticks.push({ at: t0 + h * 3600000, label: `${h}` })
  } else {
    const step = scale <= 10 ? 1 : Math.ceil(scale / 7)
    for (let i = 0; i < scale; i += step) {
      const key = shiftKey(startDay, i)
      ticks.push({ at: keyToDate(key).getTime(), label: String(Number(key.slice(8))) })
    }
  }

  const scales = BASE_SCALES.some(item => item.value === periodScale)
    ? BASE_SCALES
    : [...BASE_SCALES, { value: periodScale, label: 'Период' }].sort((a, b) => a.value - b.value)

  const caption = scale === 1 ? dayShort(endDay, true) : `${dayShort(startDay)} – ${dayShort(endDay, true)}`

  if (ctx.subs.length === 0) return <p className="muted small">В выбранном периоде нет данных.</p>

  return (
    <div>
      <div className="chip-row chip-row-compact">
        {scales.map(item => (
          <button type="button" key={item.value} className={`chip${scale === item.value ? ' active' : ''}`}
            onClick={() => setScale(item.value)}>{item.label}</button>
        ))}
      </div>
      <div className="calendar-navigation">
        <button type="button" className="calendar-nav-button" aria-label="Назад" onClick={() => setEndDay(shiftKey(endDay, -scale))}>‹</button>
        <strong>{caption}</strong>
        <button type="button" className="calendar-nav-button" aria-label="Вперёд" disabled={endDay >= ctx.today}
          onClick={() => { const next = shiftKey(endDay, scale); setEndDay(next > ctx.today ? ctx.today : next) }}>›</button>
      </div>
      {endDay !== ctx.today && <button type="button" className="link-button" onClick={() => setEndDay(ctx.today)}>К сегодняшнему дню</button>}

      <div className="chart-wrap">
        <svg className="bar-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Лента событий по веществам">
          {ticks.map(tick => (
            <g key={tick.at}>
              <line className="grid-line" x1={x(tick.at)} x2={x(tick.at)} y1={PT - 4} y2={H - 6} />
              <text x={x(tick.at) + 2} y={12} fontSize="10">{tick.label}</text>
            </g>
          ))}
          {nowTime >= t0 && nowTime < t1 && <line x1={x(nowTime)} x2={x(nowTime)} y1={PT - 4} y2={H - 6} stroke="#f0f1f5" strokeDasharray="2 3" opacity="0.6" />}
          {model.map(({ sub, clusters, totals }, index) => {
            const y = PT + index * ROW + ROW / 2
            return (
              <g key={sub.id}>
                <line className="axis-line" x1={PL} x2={W - PR} y1={y} y2={y} opacity="0.35" />
                <text x={PL - 6} y={y + 3} textAnchor="end" fontSize="12">{sub.name.length > 9 ? `${sub.name.slice(0, 8)}…` : sub.name}</text>
                {totals.map(row => {
                  const left = x(keyToDate(row.day).getTime())
                  const width = Math.max(3, x(keyToDate(shiftKey(row.day, 1)).getTime()) - left - 1)
                  const show = () => setSheet({ title: sub.name, subtitle: 'Итог за день', lines: [`${dayShort(row.day)}, ${eventLine(row, timeOf(row))}`], notes: [] })
                  return (
                    <g key={row.entry.id} className="ov-point" tabIndex={0} role="button" aria-label={`${sub.name}, ${dayShort(row.day)}: итог за день`}
                      onClick={show} onKeyDown={event => { if (event.key === 'Enter') show() }}>
                      <rect x={left} y={y - 7} width={width} height={14} rx={3} fill={`rgba(${ctx.colors.get(sub.id) ?? '100, 160, 130'}, .45)`} stroke={`rgb(${ctx.colors.get(sub.id) ?? '100, 160, 130'})`} />
                      {width > 12 && <text x={left + width / 2} y={y + 3} textAnchor="middle" fontSize="9" fill="#f0f1f5">Σ</text>}
                      <title>{`${dayShort(row.day)}: итог за день`}</title>
                    </g>
                  )
                })}
                {clusters.map((cluster, i) => {
                  const fill = cluster.state === 'over' ? OVER : cluster.state === 'near' ? NEAR : `rgb(${ctx.colors.get(sub.id) ?? '100, 160, 130'})`
                  const many = cluster.rows.length > 1
                  return (
                    <g key={i} className="ov-point" tabIndex={0} role="button"
                      aria-label={`${sub.name}: ${eventsWord(cluster.rows.length)}`}
                      onClick={() => setSheet({
                        title: sub.name,
                        subtitle: eventsWord(cluster.rows.length),
                        lines: cluster.rows.map(row => `${dayShort(row.day)}, ${eventLine(row, formatTime(new Date(row.time)))}`),
                        notes: [],
                      })}
                      onKeyDown={event => {
                        if (event.key === 'Enter') (event.currentTarget as SVGGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }))
                      }}>
                      <circle cx={cluster.x} cy={y} r={many ? 8 : 5} fill={fill} stroke="rgba(17,19,26,.6)" strokeWidth="1" />
                      {many && <text x={cluster.x} y={y + 3} textAnchor="middle" fontSize="9" fill="#101216" fontWeight="700">{cluster.rows.length}</text>}
                      <title>{cluster.rows.map(row => `${dayShort(row.day)} ${formatTime(new Date(row.time))}`).join('\n')}</title>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
      <p className="muted tiny">
        Точка — событие, число в точке — несколько близких событий. Полоса с Σ на весь день — итог за день. У каждого вещества свой цвет.
        Оранжевая и красная точки — события, достигшие лимита на событие или превысившие его. Пустое место — записей нет, это не означает, что приёма не было.
      </p>
      {sheet && <OvSheet data={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}
