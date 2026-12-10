import { useState } from 'react'
import { dayShort } from './Analytics'
import { LIMIT_LABEL, LIMIT_TYPES, STATE_LABEL } from './limits'
import { formatTime } from './settings'
import { limitHits, type OvCtx } from './overviewModel'

export default function OvLimits({ ctx }: { ctx: OvCtx }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const withLimits = ctx.allSubs.filter(sub => LIMIT_TYPES.some(type => ctx.limits[sub.id]?.[type]))
  const without = ctx.allSubs.filter(sub => !withLimits.includes(sub) && (ctx.rowsBySub.get(sub.id)?.length ?? 0) > 0)

  if (withLimits.length === 0) {
    return (
      <p className="muted small">
        Лимиты пока не заданы. Их можно задать в аналитике отдельного вещества, кнопка «Лимиты». Лимит — это число, которое ты задаёшь сам(а).
      </p>
    )
  }

  const fmtTime = (ms: number) => formatTime(new Date(ms))

  return (
    <div className="ov-limits">
      <p className="muted small">
        Показаны только лимиты, заданные тобой, и дни за выбранный период, когда они были достигнуты («Лимит») или превышены («Превышение лимита»).
        Неизвестные количества не учитываются. Суммы за день и неделю считаются по всему журналу.
      </p>
      {withLimits.map(sub => {
        const lim = ctx.limits[sub.id]
        const hits = limitHits(sub, ctx, key => dayShort(key), fmtTime)
        const isOpen = expanded.has(sub.id)
        return (
          <section className="panel ov-limit-card" key={sub.id}>
            <strong>{sub.name}{sub.archived ? ' (архив)' : ''}</strong>
            <div className="muted small">
              {LIMIT_TYPES.filter(type => lim[type]).map(type => `${LIMIT_LABEL[type]}: ${String(lim[type]!.value).replace('.', ',')} ${lim[type]!.unit}`).join(' · ')}
            </div>
            {hits.length === 0 ? (
              <p className="muted small">В этом периоде достижений лимита нет.</p>
            ) : (
              <>
                {LIMIT_TYPES.map(type => {
                  const list = hits.filter(hit => hit.type === type)
                  if (list.length === 0) return null
                  const shown = isOpen ? list : list.slice(0, 5)
                  return (
                    <div key={type} className="ov-hit-group">
                      <div className="control-label">{LIMIT_LABEL[type].toUpperCase()}</div>
                      {shown.map((hit, i) => (
                        <div key={i} className="ov-hit small">
                          <i className={`limit-swatch ${hit.state}`} />
                          <span><b>{STATE_LABEL[hit.state]}.</b> {hit.text}</span>
                        </div>
                      ))}
                      {!isOpen && list.length > 5 && <span className="muted tiny">…и ещё {list.length - 5}</span>}
                    </div>
                  )
                })}
                {hits.length > 5 && (
                  <button type="button" className="link-button" onClick={() => setExpanded(prev => {
                    const next = new Set(prev)
                    if (next.has(sub.id)) next.delete(sub.id)
                    else next.add(sub.id)
                    return next
                  })}>
                    {isOpen ? 'Свернуть' : 'Показать все'}
                  </button>
                )}
              </>
            )}
          </section>
        )
      })}
      {without.length > 0 && (
        <p className="muted tiny">Лимиты не заданы: {without.map(sub => sub.name).join(', ')}.</p>
      )}
    </div>
  )
}
