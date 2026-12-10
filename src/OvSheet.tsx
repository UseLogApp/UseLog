export type OvSheetData = { title: string; subtitle: string; lines: string[]; notes: string[] }

export default function OvSheet({ data, onClose }: { data: OvSheetData; onClose: () => void }) {
  return (
    <div className="sheet" role="dialog" aria-label={data.title}>
      <div className="sheet-head">
        <div>
          <strong>{data.title}</strong>
          <div className="muted small">{data.subtitle}</div>
        </div>
        <button type="button" className="calendar-close" onClick={onClose} aria-label="Закрыть">×</button>
      </div>
      {data.notes.map(note => <div className="sheet-absence" key={note}><span>{note}</span></div>)}
      {data.lines.slice(0, 40).map((line, i) => <div className="sheet-event" key={i}><span>{line}</span></div>)}
      {data.lines.length > 40 && <p className="muted tiny">Показаны первые 40 из {data.lines.length}.</p>}
      {data.lines.length === 0 && data.notes.length === 0 && <p className="muted small">Записей нет. Это не означает, что приёма не было.</p>}
    </div>
  )
}
