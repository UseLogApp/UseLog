import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayShort, recordsText, timeOf } from './Analytics'
import OvSheet, { type OvSheetData } from './OvSheet'
import { dayCounts, eventLine, hasDayTotals, matrixColumns, rowsInRange, rowsInColumn, type MatrixColumn, type OvCtx } from './overviewModel'

export default function OvMatrix({ ctx }: { ctx: OvCtx }) {
  const [sheet, setSheet] = useState<OvSheetData | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const model = useMemo(() => {
    const { columns, weekly, hourly } = matrixColumns(ctx.from, ctx.to, hasDayTotals(ctx))
    const rows = ctx.subs.map(sub => {
      const all = ctx.rowsBySub.get(sub.id) ?? []
      const abs = ctx.absBySub.get(sub.id)
      // Для одного дня считаем по часам, иначе — по заранее подсчитанным дням.
      const counts = hourly ? null : dayCounts(all)
      const cells = columns.map(col => {
        let count = 0
        let absent = 0
        if (counts) {
          for (let d = col.from; d <= col.to; d = shiftDay(d)) {
            count += counts.get(d) ?? 0
            if (abs?.has(d)) absent += 1
          }
        } else {
          count = rowsInColumn(all, col).length
          if (abs?.has(col.from)) absent = 1
        }
        const inCell = rowsInColumn(all, col)
        const totals = inCell.filter(row => row.isDay).length
        return { count, absent, totals, text: recordsText(inCell), events: rowsInRange(inCell, col.from, col.to).length - totals }
      })
      return { sub, cells }
    })
    return { columns, weekly, hourly, rows }
  }, [ctx])

  // Матрица шире экрана: открываем её на самых свежих днях, а не на начале периода.
  const columnCount = model.columns.length
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = model.hourly ? 0 : el.scrollWidth
  }, [model.hourly, columnCount, ctx.from, ctx.to, ctx.subs.length])

  const showNumbers = model.weekly || model.columns.length <= 31
  const label = (index: number) => {
    const col = model.columns[index]
    if (model.hourly) return index % 3 === 0 ? String(col.hour) : ''
    const step = model.weekly ? 4 : model.columns.length > 31 ? 7 : 1
    if (index % step !== 0) return ''
    return model.weekly ? dayShort(col.key) : String(Number(col.key.slice(8)))
  }
  const hourRange = (hour: number) => `${String(hour).padStart(2, '0')}:00–${hour === 23 ? '24' : String(hour + 1).padStart(2, '0')}:00`

  function open(subId: string, col: MatrixColumn) {
    const sub = ctx.subs.find(item => item.id === subId)
    if (!sub) return
    const rows = rowsInColumn(ctx.rowsBySub.get(subId) ?? [], col)
    const abs = [...(ctx.absBySub.get(subId)?.keys() ?? [])].filter(d => d >= col.from && d <= col.to).sort()
    setSheet({
      title: sub.name,
      subtitle: col.hour !== undefined
        ? `${dayShort(col.from, true)}, ${hourRange(col.hour)} · ${recordsText(rows)}`
        : col.from === col.to ? dayShort(col.from, true) : `${dayShort(col.from)} – ${dayShort(col.to, true)} · ${recordsText(rows)}`,
      lines: rows.map(row => `${col.from === col.to ? '' : `${dayShort(row.day)}, `}${eventLine(row, timeOf(row))}`),
      notes: abs.map(d => `${dayShort(d)}: подтверждено отсутствие приёма`),
    })
  }

  if (ctx.subs.length === 0) return <p className="muted small">В выбранном периоде нет данных.</p>

  return (
    <div>
      <div className="ov-scroll" ref={scrollRef}>
        <table className="ov-matrix">
          <thead>
            <tr>
              <th className="ov-sticky" />
              {model.columns.map((col, i) => <th key={col.key} title={col.hour !== undefined ? hourRange(col.hour) : dayShort(col.key, true)}>{label(i)}</th>)}
            </tr>
          </thead>
          <tbody>
            {model.rows.map(({ sub, cells }) => {
              const max = Math.max(1, ...cells.map(c => c.count))
              const color = ctx.colors.get(sub.id) ?? '100, 160, 130'
              return (
                <tr key={sub.id}>
                  <th className="ov-sticky" scope="row"><i className="ov-dot" style={{ background: `rgb(${color})` }} />{sub.name}{sub.archived ? ' (архив)' : ''}</th>
                  {cells.map((cell, i) => {
                    const col = model.columns[i]
                    const conflict = cell.absent > 0 && cell.count > 0
                    return (
                      <td
                        key={col.key}
                        className={[cell.count > 0 ? 'has' : '', cell.absent > 0 && cell.count === 0 ? 'absent' : '', conflict ? 'conflict' : ''].filter(Boolean).join(' ')}
                        style={cell.count > 0 ? { background: `rgba(${color}, ${0.25 + 0.75 * (cell.count / max)})` } : undefined}
                        tabIndex={0}
                        role="button"
                        aria-label={`${sub.name}, ${col.hour !== undefined ? `${dayShort(col.from, true)}, ${hourRange(col.hour)}` : `${dayShort(col.from, true)}${col.from === col.to ? '' : ` – ${dayShort(col.to, true)}`}`}: ${cell.text}`}
                        onClick={() => open(sub.id, col)}
                        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') open(sub.id, col) }}
                      >
                        {showNumbers && cell.count > 0 ? (cell.totals === 0 ? cell.count : cell.events === 0 ? 'Σ' : `${cell.events}Σ`) : cell.absent > 0 && cell.count === 0 && !model.hourly ? '○' : ''}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted tiny">
        {model.hourly
          ? 'Колонки — часы суток, число — события за час.'
          : model.weekly ? 'Колонки — календарные недели (с понедельника), число — события за неделю.' : 'Колонки — дни, число — события за день.'}
        {' '}Если колонки не помещаются, матрицу можно прокрутить вбок{model.hourly ? ': справа вечер, слева ночь' : ': справа свежие дни, слева более ранние'}.
        {' '}{model.hourly ? 'Пунктир — на этот день подтверждено отсутствие приёма.' : 'Пунктир с кружком — подтверждено отсутствие приёма.'} Σ — внесён итог за день (в цвете клетки считается как одна запись). Пустая клетка — записей нет, это не означает, что приёма не было.
        {' '}У каждого вещества свой цвет; насыщенность показывает, сколько событий в клетке по сравнению с самым «насыщенным» днём этого же вещества. Сравнивать яркость между разными веществами не нужно, для этого есть числа.
      </p>
      {sheet && <OvSheet data={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}

function shiftDay(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  const next = new Date(y, m - 1, d + 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}
