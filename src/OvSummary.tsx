import { useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { dayShort, recordsText } from './Analytics'
import { LIMIT_TYPES, STATE_LABEL } from './limits'
import { formatDateLong, formatTime } from './settings'
import { dayCounts, hasDayTotals, limitHits, matrixColumns, quantityText, rowsInColumn, rowsInRange, type OvCtx } from './overviewModel'

const W = 520
const FONT = "'Segoe UI', Roboto, Arial, sans-serif"
const INK = '#1d2230'
const MUTED = '#667085'

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

export default function OvSummary({ ctx, onClose }: { ctx: OvCtx; onClose: () => void }) {
  const [showTable, setShowTable] = useState(true)
  const [showMatrix, setShowMatrix] = useState(true)
  const [showLimits, setShowLimits] = useState(true)
  const [png, setPng] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const svgRef = useRef<SVGSVGElement>(null)

  const graphic = useMemo(() => {
    const els: ReactNode[] = []
    let y = 36
    const text = (x: number, yy: number, content: string, opts: { size?: number; weight?: number; fill?: string; anchor?: 'start' | 'end' | 'middle' } = {}) => (
      <text key={`${els.length}-${yy}-${x}`} x={x} y={yy} fontSize={opts.size ?? 13} fontWeight={opts.weight ?? 400} fill={opts.fill ?? INK} textAnchor={opts.anchor ?? 'start'} fontFamily={FONT}>{content}</text>
    )
    els.push(text(20, y, 'UseLog — сводка за период', { size: 20, weight: 700 }))
    y += 22
    els.push(text(20, y, ctx.from === ctx.to ? dayShort(ctx.from, true) : `${dayShort(ctx.from, true)} – ${dayShort(ctx.to, true)}`, { size: 13, fill: MUTED }))
    y += 18
    els.push(text(20, y, `Сформировано ${formatDateLong(new Date())} локально на этом устройстве`, { size: 11, fill: MUTED }))
    y += 26

    const subs = ctx.subs
    const rowsIn = (id: string) => rowsInRange(ctx.rowsBySub.get(id) ?? [], ctx.from, ctx.to)

    if (showTable) {
      els.push(text(20, y, 'Вещества', { size: 14, weight: 700 }))
      y += 4
      els.push(<line key={`l-${y}`} x1={20} x2={W - 20} y1={y} y2={y} stroke="#d0d5dd" />)
      y += 20
      for (const sub of subs) {
        const rows = rowsIn(sub.id)
        const days = new Set(rows.map(row => row.day)).size
        const abs = [...(ctx.absBySub.get(sub.id)?.keys() ?? [])].filter(d => d >= ctx.from && d <= ctx.to).length
        els.push(text(20, y, cut(`${sub.name}${sub.archived ? ' (архив)' : ''}`, 40), { weight: 600 }))
        y += 16
        els.push(text(20, y, `${recordsText(rows)} · дней с записями: ${days} · отмечено дней без приёма: ${abs}`, { size: 11, fill: MUTED }))
        y += 15
        els.push(text(20, y, cut(`Известные количества: ${quantityText(rows)}`, 80), { size: 11, fill: MUTED }))
        y += 22
      }
      y += 6
    }

    if (showMatrix && subs.length > 0) {
      els.push(text(20, y, 'Матрица: вещество × время', { size: 14, weight: 700 }))
      y += 14
      const { columns, weekly, hourly } = matrixColumns(ctx.from, ctx.to, hasDayTotals(ctx))
      const left = 120
      const cw = Math.max(2, Math.min(14, (W - left - 20) / columns.length))
      const ch = 14
      const counts = subs.map(sub => dayCounts(ctx.rowsBySub.get(sub.id) ?? []))
      const cellCount = (si: number, col: (typeof columns)[number]) => {
        if (hourly) return rowsInColumn(ctx.rowsBySub.get(subs[si].id) ?? [], col).length
        let total = 0
        counts[si].forEach((count, day) => { if (day >= col.from && day <= col.to) total += count })
        return total
      }
      const grid = subs.map((_, si) => columns.map(col => cellCount(si, col)))
      const maxes = grid.map(row => Math.max(1, ...row))
      subs.forEach((sub, si) => {
        els.push(text(20, y + 11, cut(sub.name, 20), { size: 11 }))
        columns.forEach((col, ci) => {
          const count = grid[si][ci]
          const abs = [...(ctx.absBySub.get(sub.id)?.keys() ?? [])].some(d => d >= col.from && d <= col.to)
          els.push(
            <rect key={`m-${si}-${ci}`} x={left + ci * cw} y={y} width={Math.max(1, cw - 1)} height={ch - 2} rx={2}
              fill={count > 0 ? `rgba(${ctx.colors.get(sub.id) ?? '40, 130, 95'}, ${0.25 + 0.75 * count / maxes[si]})` : '#f2f4f7'}
              stroke={abs ? MUTED : undefined} strokeDasharray={abs ? '2 2' : undefined} />,
          )
        })
        y += ch
      })
      y += 12
      els.push(text(left, y, hourly ? '0 ч' : dayShort(ctx.from, true), { size: 10, fill: MUTED }))
      els.push(text(left + columns.length * cw, y, hourly ? '24 ч' : dayShort(ctx.to, true), { size: 10, fill: MUTED, anchor: 'end' }))
      y += 14
      els.push(text(20, y, `${hourly ? 'Колонки — часы суток' : weekly ? 'Колонки — недели' : 'Колонки — дни'}, цвет — число записей (итог за день — одна). Пунктир — отмечено отсутствие приёма.`, { size: 10, fill: MUTED }))
      y += 26
    }

    if (showLimits) {
      const blocks = subs
        .map(sub => ({ sub, hits: limitHits(sub, ctx, key => dayShort(key), ms => formatTime(new Date(ms))) }))
        .filter(item => item.hits.length > 0)
      els.push(text(20, y, 'Лимиты, заданные тобой', { size: 14, weight: 700 }))
      y += 18
      if (!LIMIT_TYPES.some(type => subs.some(sub => ctx.limits[sub.id]?.[type]))) {
        els.push(text(20, y, 'Лимиты не заданы.', { size: 12, fill: MUTED }))
        y += 22
      } else if (blocks.length === 0) {
        els.push(text(20, y, 'В этом периоде достижений лимита нет.', { size: 12, fill: MUTED }))
        y += 22
      }
      for (const { sub, hits } of blocks) {
        els.push(text(20, y, sub.name, { weight: 600 }))
        y += 16
        hits.slice(0, 8).forEach(hit => {
          els.push(<rect key={`h-${y}-${hit.sortKey}`} x={22} y={y - 9} width={9} height={9} rx={2} fill={hit.state === 'over' ? '#d65454' : '#e8a040'} />)
          els.push(text(38, y, cut(`${STATE_LABEL[hit.state]}. ${hit.text}`, 82), { size: 11 }))
          y += 15
        })
        if (hits.length > 8) {
          els.push(text(38, y, `…и ещё ${hits.length - 8}`, { size: 11, fill: MUTED }))
          y += 15
        }
        y += 8
      }
      y += 6
    }

    els.push(<line key="foot" x1={20} x2={W - 20} y1={y} y2={y} stroke="#d0d5dd" />)
    y += 18
    for (const note of [
      'Отсутствие записи не означает отсутствие приёма.',
      'Вещества и разные единицы не суммируются.',
      'Лимиты — только числа, заданные пользователем. Приложение ничего не оценивает.',
    ]) {
      els.push(text(20, y, note, { size: 10, fill: MUTED }))
      y += 14
    }
    y += 6
    return { els, height: y }
  }, [ctx, showTable, showMatrix, showLimits])

  async function makePng() {
    const svg = svgRef.current
    if (!svg) return
    setBusy(true)
    setError('')
    try {
      const xml = new XMLSerializer().serializeToString(svg)
      const img = new Image()
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('image'))
      })
      const scale = 2
      const canvas = document.createElement('canvas')
      canvas.width = W * scale
      canvas.height = graphic.height * scale
      const context = canvas.getContext('2d')
      if (!context) throw new Error('canvas')
      context.drawImage(img, 0, 0, canvas.width, canvas.height)
      const url = canvas.toDataURL('image/png')
      setPng(url)
      const link = document.createElement('a')
      link.href = url
      link.download = `uselog-svodka-${ctx.from}_${ctx.to}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch {
      setError('Не удалось создать изображение. Попробуй «Печать / PDF» или сделай снимок экрана.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop summary-backdrop" role="presentation" onClick={onClose}>
      <div className="dialog dialog-wide summary-dialog" role="dialog" aria-modal="true" aria-label="Сводка за период" onClick={event => event.stopPropagation()}>
        <div className="dialog-head">
          <h3 className="dialog-heading">Сводка за период</h3>
          <button type="button" className="calendar-close" onClick={onClose} aria-label="Закрыть">×</button>
        </div>
        <p className="muted small">
          Сводка собирается на этом устройстве и никуда не отправляется. Комментарии к записям в неё не входят.
          Сейчас в периоде: {recordsText(ctx.subs.flatMap(sub => rowsInRange(ctx.rowsBySub.get(sub.id) ?? [], ctx.from, ctx.to)))}.
        </p>
        <div className="summary-options">
          <label className="check-row"><input type="checkbox" checked={showTable} onChange={event => setShowTable(event.target.checked)} /> Список веществ и количества</label>
          <label className="check-row"><input type="checkbox" checked={showMatrix} onChange={event => setShowMatrix(event.target.checked)} /> Матрица «вещество × время»</label>
          <label className="check-row"><input type="checkbox" checked={showLimits} onChange={event => setShowLimits(event.target.checked)} /> Лимиты</label>
        </div>

        <div className="summary-print">
          <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${graphic.height}`} width={W} height={graphic.height} role="img" aria-label="Сводка за период">
            <rect width={W} height={graphic.height} fill="#ffffff" />
            {graphic.els}
          </svg>
        </div>

        <div className="dialog-stack">
          <button type="button" className="dialog-btn dialog-btn-primary" disabled={busy} onClick={() => void makePng()}>
            {busy ? 'Готовлю…' : 'Сохранить как изображение (PNG)'}
          </button>
          <button type="button" className="dialog-btn" onClick={() => window.print()}>Печать / сохранить как PDF</button>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        {png && (
          <div className="summary-png">
            <p className="muted tiny">Если файл не скачался (например, в Telegram), нажми на картинку и удерживай, чтобы сохранить её.</p>
            <img src={png} alt="Сводка за период" />
          </div>
        )}
      </div>
      {createPortal(
        <div className="print-only">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${graphic.height}`}>
            <rect width={W} height={graphic.height} fill="#ffffff" />
            {graphic.els}
          </svg>
        </div>,
        document.body,
      )}
    </div>
  )
}
