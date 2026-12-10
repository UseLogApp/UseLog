// Напоминания от бота. Приложение само ничего не отправляет: оно собирает ссылку на бота
// с настройками, а Telegram открывает чат и передаёт их боту (см. папку reminder-bot).

/** Имя бота без «@», в котором размещено приложение (например, 'UseLogAppBot'). Пока пусто — раздел «Напоминания» скрыт. */
export const BOT_USERNAME = 'UseLogAppBot'

export const remindersConfigured = BOT_USERNAME.length > 0

export const WEEKDAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export type SentReminder = {
  time: string // «ЧЧ:ММ»
  days: string // 7 символов 0/1, с понедельника
  tz: string
}

const STORAGE_KEY = 'uselog-reminder-v1'
const TZ_RE = /^[A-Za-z0-9_/-]+$/

/** Часовой пояс устройства, например Europe/Moscow. Пустая строка, если определить не удалось или он не подходит для ссылки. */
export function deviceTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    return tz && TZ_RE.test(tz) ? tz : ''
  } catch {
    return ''
  }
}

/** Параметр ссылки: r_ЧЧММ_ДНИ_ПОЯС. В названии пояса «/» заменён на «--», потому что Telegram не пропускает «/». */
export function buildPayload(plan: SentReminder): string {
  return `r_${plan.time.replace(':', '')}_${plan.days}_${plan.tz.replace(/\//g, '--')}`
}

export function buildBotLink(payload: string): string {
  return `https://t.me/${BOT_USERNAME}?start=${payload}`
}

export const OFF_PAYLOAD = 'r_off'

export function describeDays(days: string): string {
  if (days === '1111111') return 'каждый день'
  return `по дням: ${WEEKDAY_LABELS.filter((_, index) => days[index] === '1').join(', ')}`
}

// Что мы отправили боту в последний раз. Приложение не может узнать у бота, дошла ли настройка,
// поэтому это только память о последнем нажатии кнопки.
export function loadSentReminder(): SentReminder | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<SentReminder>
    if (typeof data.time === 'string' && typeof data.days === 'string' && typeof data.tz === 'string'
      && /^\d{2}:\d{2}$/.test(data.time) && /^[01]{7}$/.test(data.days)) {
      return { time: data.time, days: data.days, tz: data.tz }
    }
  } catch {
    // Повреждённое значение считаем отсутствующим.
  }
  return null
}

export function saveSentReminder(plan: SentReminder | null) {
  try {
    if (plan) localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Без хранилища страница просто не запомнит статус.
  }
}
