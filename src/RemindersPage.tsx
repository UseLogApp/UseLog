import { useState } from 'react'
import { isInsideTelegram, openTelegramLink } from './telegram'
import {
  OFF_PAYLOAD,
  WEEKDAY_LABELS,
  buildBotLink,
  buildPayload,
  describeDays,
  deviceTimeZone,
  loadSentReminder,
  saveSentReminder,
  type SentReminder,
} from './reminders'

// Страница «Напоминания»: время, дни и кнопка. Настройки получает бот, когда открывается чат по ссылке.
export default function RemindersPage() {
  const [sent, setSent] = useState<SentReminder | null>(() => loadSentReminder())
  const [time, setTime] = useState(() => sent?.time ?? '21:00')
  const [days, setDays] = useState<string>(() => sent?.days ?? '1111111')
  const [failed, setFailed] = useState(false)
  const tz = deviceTimeZone()
  const insideTelegram = isInsideTelegram()

  const timeValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  const canSend = insideTelegram && tz !== '' && timeValid && days.includes('1')

  function toggleDay(index: number) {
    setDays(current => current.slice(0, index) + (current[index] === '1' ? '0' : '1') + current.slice(index + 1))
  }

  function enable() {
    const plan: SentReminder = { time, days, tz }
    const opened = openTelegramLink(buildBotLink(buildPayload(plan)))
    setFailed(!opened)
    if (opened) {
      saveSentReminder(plan)
      setSent(plan)
    }
  }

  function disable() {
    const opened = openTelegramLink(buildBotLink(OFF_PAYLOAD))
    setFailed(!opened)
    if (opened) {
      saveSentReminder(null)
      setSent(null)
    }
  }

  return (
    <>
      <p className="info-lead">
        Если хочешь, бот в Telegram будет присылать сообщение-напоминание внести записи. Оно нейтральное: в нём
        нет названий веществ и никаких данных из журнала.
      </p>

      {!insideTelegram && (
        <p className="muted small">Напоминания настраиваются только внутри Telegram: открой UseLog через бота.</p>
      )}

      <div className="settings-label">Время</div>
      <input
        type="time"
        className="reminder-time"
        value={time}
        onChange={event => setTime(event.target.value)}
        aria-label="Время напоминания"
      />

      <div className="settings-label">Дни</div>
      <div className="chip-row period-chips" role="group" aria-label="Дни недели">
        {WEEKDAY_LABELS.map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={days[index] === '1'}
            className={`chip${days[index] === '1' ? ' active' : ''}`}
            onClick={() => toggleDay(index)}
          >
            {label}
          </button>
        ))}
      </div>
      {!days.includes('1') && <p className="muted small">Выбери хотя бы один день.</p>}

      <p className="muted small">
        {tz ? `Часовой пояс: ${tz.replace(/_/g, ' ')} (берётся с устройства).` : 'Не удалось определить часовой пояс устройства, поэтому напоминания включить нельзя.'}
      </p>

      <div className="reminder-actions">
        <button type="button" className="primary-button" disabled={!canSend} onClick={enable}>
          {sent ? 'Сохранить изменения' : 'Включить напоминание'}
        </button>
        {sent && (
          <button type="button" className="secondary-button" disabled={!insideTelegram} onClick={disable}>
            Выключить
          </button>
        )}
      </div>

      {failed && (
        <p className="muted small" role="status">Не удалось открыть чат с ботом. Попробуй ещё раз.</p>
      )}

      {sent && (
        <p className="muted small" role="status">
          Последнее, что отправлено боту: {describeDays(sent.days)} в {sent.time}. Бот подтверждает настройку
          сообщением в чате. Если сообщения нет, нажми кнопку ещё раз.
        </p>
      )}

      <p className="muted small">
        После нажатия откроется чат с ботом: если это первый раз, нажми там «Начать». Чтобы получать напоминания,
        бота нельзя блокировать. Если заблокируешь, расписание удалится само.
      </p>
      <p className="muted small">
        Боту передаются только время, дни и часовой пояс. Telegram сам сообщает боту номер твоего чата,
        без него отправить сообщение невозможно. Записи из журнала не передаются. Подробности — в разделе
        «Данные и конфиденциальность».
      </p>
    </>
  )
}
