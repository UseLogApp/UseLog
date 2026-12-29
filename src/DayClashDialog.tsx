// Выбор пользователя, когда итог за день пересекается с другими записями того же вещества.

export default function DayClashDialog({
  title,
  message,
  records,
  actions,
  onBack,
}: {
  title: string
  message: string
  records: string[]
  actions: Array<{ label: string; run: () => void }>
  onBack: () => void
}) {
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog dialog-wide" role="alertdialog" aria-modal="true" aria-label={title}>
        <h3 className="dialog-heading">{title}</h3>
        <p className="small">{message}</p>
        <ul className="conflict-list">
          {records.map((record, index) => <li key={index}>{record}</li>)}
        </ul>
        <div className="dialog-stack">
          {actions.map((action, index) => (
            <button type="button" key={action.label} className={`dialog-btn${index === 0 ? ' dialog-btn-primary' : ''}`} onClick={action.run}>
              {action.label}
            </button>
          ))}
          <button type="button" className="dialog-btn" onClick={onBack}>Вернуться к форме</button>
        </div>
      </div>
    </div>
  )
}
