import { useState } from 'react'
import { dayShort, diffDays, eventsWord, keyToDate, plural, recordsText, shiftKey, timeOf } from './Analytics'
import { formatTime } from './settings'
import OvSheet, { type OvSheetData } from './OvSheet'
import { eventLine, rowsInRange, type OvCtx } from './overviewModel'

type Mode = 'days' | 'time'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const pad = (n: number) => String(n).padStart(2, '0')
const monthIndexOf = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1
const FALLBACK = '210, 190, 90'

export default function OvCompare({ ctx }: { ctx: OvCtx }) {
  const options = ctx.allSubs.filter(sub => (ctx.rowsBySub.get(sub.id)?.length ?? 0) > 0)
  const [aId, setA] = useState('')
  const [bId, setB] = useState('')
  const [modeChoice, setMode] = useState<Mode | null>(null)
  const [monthChoice, setMonth] = useState<Date | null>(null)
  const [pageEnd, setPageEnd] = useState<string | null>(null)
  const [sheet, setSheet] = useState<OvSheetData | null>(null)

  if (options.length < 2) return <p className="muted small">Для сравнения нужны хотя бы два вещества с записями.</p>

  // Пока вид не выбран вручную, он подбирается под период: на коротком удобнее строки по времени, на длинном — календарь.
  const periodDays = diffDays(ctx.from, ctx.to) + 1
  const mode: Mode = modeChoice ?? (periodDays <= 14 ? 'time' : 'days')

  const a = options.find(sub => sub.id === aId) ?? options[0]
  const b = options.find(sub => sub.id === bId && sub.id !== a.id) ?? options.find(sub => sub.id !== a.id) ?? options[1]

  const colorA = ctx.colors.get(a.id) ?? '100, 160, 130'
  let colorB = ctx.colors.get(b.id) ?? '110, 145, 190'
  if (colorB === colorA) colorB = FALLBACK

  const rowsA = rowsInRange(ctx.rowsBySub.get(a.id) ?? [], ctx.from, ctx.to)
  const rowsB = rowsInRange(ctx.rowsBySub.get(b.id) ?? [], ctx.from, ctx.to)
  const daysA = new Set(rowsA.map(row => row.day))
  const daysB = new Set(rowsB.map(row => row.day))
  const absA = ctx.absBySub.get(a.id)
  const absB = ctx.absBySub.get(b.id)

  // «Из N» — дни, когда была запись хотя бы одного из двух веществ.
  const union = new Set([...daysA, ...daysB])
  let both = 0
  daysA.forEach(day => { if (daysB.has(day)) both += 1 })
  const onlyA = daysA.size - both
  const onlyB = daysB.size - both
  const small = rowsA.length < 10 || rowsB.length < 10

  function openDay(day: string) {
    const events = [...rowsA.filter(row => row.day === day).map(row => ({ row, name: a.name })), ...rowsB.filter(row => row.day === day).map(row => ({ row, name: b.name }))]
      .sort((x, y) => x.row.time - y.row.time)
    const notes: string[] = []
    if (absA?.has(day)) notes.push(`${a.name}: подтверждено отсутствие приёма`)
    if (absB?.has(day)) notes.push(`${b.name}: подтверждено отсутствие приёма`)
    setSheet({
      title: dayShort(day, true),
      subtitle: events.length > 0 ? recordsText(events.map(item => item.row)) : 'Записей нет',
      lines: events.map(({ row, name }) => eventLine(row, `${timeOf(row)}, ${name}`)),
      notes,
    })
  }

  // ── календарь
  // Месяц календаря всегда внутри периода: по умолчанию последний месяц периода, а при смене периода он подтягивается.
  const minIndex = monthIndexOf(ctx.from)
  const maxIndex = monthIndexOf(ctx.to)
  const wanted = monthChoice ? monthChoice.getFullYear() * 12 + monthChoice.getMonth() : maxIndex
  const curIndex = Math.min(maxIndex, Math.max(minIndex, wanted))
  const year = Math.floor(curIndex / 12)
  const mi = curIndex % 12
  const month = new Date(year, mi, 1)
  const daysInMonth = new Date(year, mi + 1, 0).getDate()
  const firstWeekday = (new Date(year, mi, 1).getDay() + 6) % 7
  const monthName = month.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })

  const cellStyle = (day: string) => {
    const hasA = daysA.has(day)
    const hasB = daysB.has(day)
    if (hasA && hasB) return { background: `linear-gradient(135deg, rgb(${colorA}) 50%, rgb(${colorB}) 50%)`, color: '#fff' }
    if (hasA) return { background: `rgb(${colorA})`, color: '#fff' }
    if (hasB) return { background: `rgb(${colorB})`, color: '#fff' }
    return undefined
  }

  // ── по времени: 14 дней на странице, листается назад и вперёд
  const end = pageEnd && pageEnd >= ctx.from && pageEnd <= ctx.to ? pageEnd : ctx.to
  const start = shiftKey(end, -13)
  const days: string[] = []
  for (let i = 0; i < 14; i += 1) {
    const day = shiftKey(end, -i)
    if (day >= ctx.from) days.push(day)
  }
  const W = 400
  const PL = 58
  const PR = 10
  const PT = 20
  const ROW = 28
  const H = PT + days.length * ROW + 6
  const px = (ms: number, day: string) => PL + ((ms - keyToDate(day).getTime()) / 86400000) * (W - PL - PR)

  return (
    <div className="ov-compare">
      <p className="muted small">
        Сравнение времени приёмов двух веществ за выбранный период. Приложение показывает только совпадения во времени, а не причины и связи.
      </p>
      <div className="ov-pick">
        <label className="small">Вещество А
          <select className="dialog-input" value={a.id} onChange={event => setA(event.target.value)}>
            {options.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
          </select>
        </label>
        <label className="small">Вещество Б
          <select className="dialog-input" value={b.id} onChange={event => setB(event.target.value)}>
            {options.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
          </select>
        </label>
      </div>
      {aId && bId && aId === bId && <p className="field-error">Выбери два разных вещества.</p>}

      <div className="ov-legend small">
        <span><i className="ov-dot" style={{ background: `rgb(${colorA})` }} />А — {a.name}: {recordsText(rowsA)}</span>
        <span><i className="ov-dot ov-diamond" style={{ background: `rgb(${colorB})` }} />Б — {b.name}: {recordsText(rowsB)}</span>
      </div>

      <div className="ov-headline">
        <strong>Оба: {both} {plural(both, 'день', 'дня', 'дней')} из {union.size}</strong>
        <span className="muted small">только А: {onlyA} · только Б: {onlyB}</span>
      </div>
      <p className="muted tiny">
        «Из {union.size}» — дни, в которые была запись хотя бы одного из двух веществ. Дни без записей не учитываются: отсутствие записи не означает отсутствие приёма.
        {small && ' Данных мало, совпадения могут быть случайными.'}
      </p>

      <div className="chip-row chip-row-compact" role="tablist" aria-label="Вид сравнения">
        <button type="button" role="tab" aria-selected={mode === 'days'} className={`chip${mode === 'days' ? ' active' : ''}`} onClick={() => setMode('days')}>По дням</button>
        <button type="button" role="tab" aria-selected={mode === 'time'} className={`chip${mode === 'time' ? ' active' : ''}`} onClick={() => setMode('time')}>По времени</button>
      </div>

      {mode === 'days' && (
        <div className="calendar-block">
          <div className="calendar-navigation">
            <button type="button" className="calendar-nav-button" aria-label="Предыдущий месяц" disabled={curIndex <= minIndex} onClick={() => setMonth(new Date(year, mi - 1, 1))}>‹</button>
            <strong>{monthName}</strong>
            <button type="button" className="calendar-nav-button" aria-label="Следующий месяц" disabled={curIndex >= maxIndex} onClick={() => setMonth(new Date(year, mi + 1, 1))}>›</button>
          </div>
          <div className="calendar-grid">
            {WEEKDAYS.map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
            {Array.from({ length: firstWeekday }, (_, i) => <div className="calendar-empty" key={`e-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = `${year}-${pad(mi + 1)}-${pad(i + 1)}`
              const inPeriod = day >= ctx.from && day <= ctx.to
              const marked = inPeriod && (absA?.has(day) || absB?.has(day))
              return (
                <button
                  type="button"
                  key={day}
                  disabled={!inPeriod}
                  className={['calendar-day', 'ov-cmp-day', marked ? 'ov-abs-mark' : ''].filter(Boolean).join(' ')}
                  style={inPeriod ? cellStyle(day) : { opacity: 0.3 }}
                  aria-label={`${i + 1}: ${daysA.has(day) ? 'есть А' : ''} ${daysB.has(day) ? 'есть Б' : ''}`}
                  onClick={() => openDay(day)}
                >
                  <span>{i + 1}</span>
                </button>
              )
            })}
          </div>
          <div className="ov-legend tiny muted">
            <span><i className="ov-dot" style={{ background: `rgb(${colorA})` }} />только А</span>
            <span><i className="ov-dot" style={{ background: `rgb(${colorB})` }} />только Б</span>
            <span><i className="ov-dot" style={{ background: `linear-gradient(135deg, rgb(${colorA}) 50%, rgb(${colorB}) 50%)` }} />оба</span>
            <span><i className="ov-dot ov-dashed" />подтверждено отсутствие А или Б</span>
          </div>
          <p className="muted tiny">Серые дни — записей ни по А, ни по Б нет. Это не означает, что приёма не было. Нажми на день, чтобы увидеть время приёмов.</p>
        </div>
      )}

      {mode === 'time' && (
        <div>
          <div className="calendar-navigation">
            <button type="button" className="calendar-nav-button" aria-label="Раньше" disabled={start <= ctx.from} onClick={() => setPageEnd(shiftKey(start, -1))}>‹</button>
            <strong>{dayShort(days[days.length - 1] ?? end)} – {dayShort(end, true)}</strong>
            <button type="button" className="calendar-nav-button" aria-label="Позже" disabled={end >= ctx.to} onClick={() => { const next = shiftKey(end, 14); setPageEnd(next > ctx.to ? ctx.to : next) }}>›</button>
          </div>
          <div className="chart-wrap">
            <svg className="bar-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Приёмы двух веществ по времени суток, по дням">
              {[0, 6, 12, 18, 24].map(h => (
                <g key={h}>
                  <line className="grid-line" x1={PL + (h / 24) * (W - PL - PR)} x2={PL + (h / 24) * (W - PL - PR)} y1={PT - 4} y2={H - 4} />
                  <text x={PL + (h / 24) * (W - PL - PR)} y={12} fontSize="10" textAnchor="middle">{h}</text>
                </g>
              ))}
              {days.map((day, index) => {
                const y = PT + index * ROW
                const evA = rowsA.filter(row => row.day === day && !row.isDay)
                const evB = rowsB.filter(row => row.day === day && !row.isDay)
                const totalA = rowsA.some(row => row.day === day && row.isDay)
                const totalB = rowsB.some(row => row.day === day && row.isDay)
                return (
                  <g key={day} className="ov-point" tabIndex={0} role="button" aria-label={`${dayShort(day, true)}: ${eventsWord(evA.length + evB.length)}${totalA ? ', итог за день по А' : ''}${totalB ? ', итог за день по Б' : ''}`}
                    onClick={() => openDay(day)}
                    onKeyDown={event => { if (event.key === 'Enter') openDay(day) }}>
                    <rect x={PL} y={y} width={W - PL - PR} height={ROW - 2} fill="transparent" />
                    <line className="axis-line" x1={PL} x2={W - PR} y1={y + ROW - 2} y2={y + ROW - 2} opacity="0.2" />
                    <text x={PL - 6} y={y + ROW / 2 + 3} textAnchor="end" fontSize="11">{dayShort(day)}</text>
                    {totalA && <rect x={PL} y={y + 4} width={W - PL - PR} height={8} rx={3} fill={`rgb(${colorA})`} opacity="0.4" />}
                    {totalB && <rect x={PL} y={y + 14} width={W - PL - PR} height={8} rx={3} fill={`rgb(${colorB})`} opacity="0.4" />}
                    {evA.map(row => (
                      <circle key={row.entry.id} cx={px(row.time, day)} cy={y + 8} r={5} fill={`rgb(${colorA})`} stroke="rgba(17,19,26,.6)" strokeWidth="1">
                        <title>{`${a.name} ${formatTime(new Date(row.time))}`}</title>
                      </circle>
                    ))}
                    {evB.map(row => (
                      <rect key={row.entry.id} x={px(row.time, day) - 4.5} y={y + 14.5 - 4.5} width={9} height={9} transform={`rotate(45 ${px(row.time, day)} ${y + 14.5})`} fill={`rgb(${colorB})`} stroke="rgba(17,19,26,.6)" strokeWidth="1">
                        <title>{`${b.name} ${formatTime(new Date(row.time))}`}</title>
                      </rect>
                    ))}
                  </g>
                )
              })}
            </svg>
          </div>
          <p className="muted tiny">
            Каждая строка — один день, слева направо 24 часа. Круг — А, ромб — Б, широкая полоса — итог за день (без времени). Чем ближе точки друг к другу по горизонтали, тем ближе по времени приёмы.
            Строка без точек — записей нет, это не означает, что приёма не было. Нажми на строку, чтобы увидеть время.
          </p>
        </div>
      )}
      {sheet && <OvSheet data={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}
