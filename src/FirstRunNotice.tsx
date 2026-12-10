import { useEffect, useRef, useState } from 'react'
import WinkSmile from './WinkSmile'
import { AppTagline } from './appInfo'

// Информационное окно при первом запуске. Показывается один раз на устройстве,
// закрывается только кнопкой (не по Escape и не по нажатию на фон).

const SEEN_KEY = 'uselog-first-run-v1'

function wasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export default function FirstRunNotice() {
  const [open, setOpen] = useState(() => !wasSeen())
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) buttonRef.current?.focus()
  }, [open])

  if (!open) return null

  function accept() {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Если сохранить не удалось, окно закрывается до следующего запуска.
    }
    setOpen(false)
  }

  return (
    <div className="dialog-backdrop first-run-backdrop">
      <div className="dialog first-run" role="dialog" aria-modal="true" aria-labelledby="first-run-title">
        <h2 id="first-run-title">О UseLog</h2>
        <div className="first-run-tagline">
          <AppTagline />
        </div>
        <p>
          UseLog — личный журнал для учёта приёма лекарств и других веществ и для самонаблюдения. Он помогает
          вести собственные записи, замечать закономерности и может быть полезен в рамках индивидуальных стратегий
          снижения вреда.
        </p>
        <p>
          Приложение не поощряет употребление веществ и не даёт инструкций по их незаконному приобретению или
          потреблению. Незаконный оборот и потребление наркотических средств и психотропных веществ вредят здоровью
          и влекут ответственность по закону.
        </p>
        <p>
          Записи хранятся только на твоём устройстве, разработчик не имеет к ним доступа. Если очистить данные
          приложения или хранилище устройства, записи могут пропасть, поэтому иногда делай резервную копию.
          Подробности — в настройках.
        </p>
        <p>
          UseLog — некоммерческий личный проект. Я буду рада, если он кому-то пригодится.
        </p>
        <div className="first-run-welcome" aria-label="Снижайте вред и берегите себя. Welcome">
          <span>Снижайте вред и берегите себя. Welcome</span>
          <WinkSmile />
        </div>
        <div className="dialog-actions">
          <button ref={buttonRef} type="button" className="dialog-btn dialog-btn-primary" onClick={accept}>
            Начать
          </button>
        </div>
      </div>
    </div>
  )
}
