// Чистая логика без обращения к Telegram и базе: разбор настроек и расчёт ближайшей отправки.
// Вынесена отдельно, чтобы её можно было проверить тестами (npm test).

const PAYLOAD_RE = /^r_(\d{2})(\d{2})_([01]{7})_(.+)$/

/**
 * Разбирает параметр ссылки t.me/бот?start=... , который собирает приложение.
 * Формат: r_ЧЧММ_ДНИ_ПОЯС, где ДНИ — 7 символов 0/1 (пн…вс), а в названии пояса «/» заменён на «--».
 * Пример: r_2100_1111111_Europe--Moscow
 * @returns {{ time: string, days: string, tz: string } | null}
 */
export function parsePayload(payload) {
  const match = PAYLOAD_RE.exec(payload)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  const days = match[3]
  if (!days.includes('1')) return null
  const tz = match[4].replace(/--/g, '/')
  if (!isValidTimeZone(tz)) return null
  return { time: `${match[1]}:${match[2]}`, days, tz }
}

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

// Местные дата и время в часовом поясе для момента `ms`.
function localParts(tz, ms) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(ms))
  const get = type => Number(parts.find(part => part.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), second: get('second') }
}

// Смещение пояса от UTC в минутах в момент `ms` (для Москвы: 180).
export function offsetMinutes(tz, ms) {
  const p = localParts(tz, ms)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000)
}

/**
 * Ближайший момент строго после `nowMs`, когда по местным часам наступает `time` в один из выбранных дней.
 * Учитывает переход на летнее время. Возвращает Unix-время в секундах.
 */
export function nextFire(nowMs, time, days, tz) {
  const [hours, minutes] = time.split(':').map(Number)
  const today = localParts(tz, nowMs)
  for (let shift = 0; shift <= 8; shift += 1) {
    const midnight = Date.UTC(today.year, today.month - 1, today.day + shift)
    const weekday = (new Date(midnight).getUTCDay() + 6) % 7 // 0 = понедельник
    if (days[weekday] !== '1') continue
    const wall = midnight + (hours * 60 + minutes) * 60000
    // Два приближения: смещение на нужную дату может отличаться от смещения «сейчас» из-за перехода на летнее время.
    let utc = wall - offsetMinutes(tz, wall) * 60000
    utc = wall - offsetMinutes(tz, utc) * 60000
    if (utc > nowMs) return Math.floor(utc / 1000)
  }
  return null
}

const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/** Человекочитаемое описание дней: «каждый день» или «по дням: пн, ср, пт». */
export function describeDays(days) {
  if (days === '1111111') return 'каждый день'
  return `по дням: ${WEEKDAYS.filter((_, index) => days[index] === '1').join(', ')}`
}
