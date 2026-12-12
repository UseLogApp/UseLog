import { useEffect, useRef, useState } from 'react'
import { CHECK_EVENT } from './checkmark'

const VISIBLE_MS = 1250

// Галочка по центру экрана: рисуется одним росчерком, потом всё плавно гаснет.
// Повторный вызов запускает анимацию заново. Не перехватывает нажатия.
export default function CheckmarkOverlay() {
  const [run, setRun] = useState(0)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const onCheck = () => {
      setRun(value => value + 1)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setRun(0), VISIBLE_MS)
    }
    window.addEventListener(CHECK_EVENT, onCheck)
    return () => {
      window.removeEventListener(CHECK_EVENT, onCheck)
      window.clearTimeout(timer.current)
    }
  }, [])

  if (run === 0) return null

  return (
    <div className="check-overlay" key={run} role="status" aria-live="polite">
      <div className="check-badge">
        <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
          <path className="check-tick" d="M29 50 L42 63 L68 35" pathLength="100" />
        </svg>
      </div>
      <span className="check-sr">Готово</span>
    </div>
  )
}
