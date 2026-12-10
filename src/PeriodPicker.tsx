import { PERIOD_OPTIONS, type PeriodState } from './periods'

// Выбор периода: готовые варианты и «Свой период» с двумя датами. Одинаково работает в обеих вкладках аналитики.
export default function PeriodPicker({
  value,
  onChange,
  idPrefix,
}: {
  value: PeriodState
  onChange: (next: PeriodState) => void
  idPrefix: string
}) {
  // Пустое значение (поле очищено или набрано не до конца) игнорируется: период не меняется.
  // Если дата «с» позже даты «по» (или наоборот), вторая дата подтягивается следом, поэтому период всегда корректен.
  function setFrom(next: string) {
    if (!next) return
    onChange({ ...value, kind: 'custom', from: next, to: next > value.to ? next : value.to })
  }
  function setTo(next: string) {
    if (!next) return
    onChange({ ...value, kind: 'custom', to: next, from: next < value.from ? next : value.from })
  }

  return (
    <>
      <div className="control-label">ПЕРИОД</div>
      <div className="chip-row period-chips" role="group" aria-label="Период">
        {PERIOD_OPTIONS.map(option => (
          <button
            type="button"
            key={String(option.kind)}
            aria-pressed={value.kind === option.kind}
            className={`chip${value.kind === option.kind ? ' active' : ''}`}
            onClick={() => onChange({ ...value, kind: option.kind })}
          >
            {option.label}
          </button>
        ))}
      </div>
      {value.kind === 'custom' && (
        <div className="period-custom">
          <div>
            <label htmlFor={`${idPrefix}-from`}>С</label>
            <input id={`${idPrefix}-from`} type="date" value={value.from} onChange={event => setFrom(event.target.value)} />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-to`}>По</label>
            <input id={`${idPrefix}-to`} type="date" value={value.to} onChange={event => setTo(event.target.value)} />
          </div>
        </div>
      )}
    </>
  )
}
