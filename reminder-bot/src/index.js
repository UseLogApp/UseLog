// Напоминания UseLog. Cloudflare Worker с двумя входами:
//  • fetch — вебхук Telegram: бот получает настройки из ссылки, которую открыло приложение;
//  • scheduled — раз в минуту отправляет напоминания тем, кому пора.
// В базе лежит только расписание (номер чата, время, дни, часовой пояс). Записей журнала здесь нет.

import { describeDays, nextFire, parsePayload } from './schedule.js'

const BATCH = 30 // сколько напоминаний отправляем за один запуск (остальные уйдут в следующую минуту)
const STALE_SECONDS = 3600 // если отправка опоздала больше чем на час (сбой), пропускаем её, а не шлём с опозданием

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('UseLog reminders')
    // Telegram присылает секрет, который мы задали при подключении вебхука: чужие запросы отбрасываем.
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) {
      return new Response('forbidden', { status: 403 })
    }
    let update
    try {
      update = await request.json()
    } catch {
      return new Response('ok')
    }
    try {
      await handleUpdate(update, env)
    } catch (error) {
      console.error('update failed', error)
    }
    return new Response('ok')
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(sendDue(env))
  },
}

async function handleUpdate(update, env) {
  const message = update.message
  if (!message || message.chat?.type !== 'private' || typeof message.text !== 'string') return
  const chatId = message.chat.id

  const start = /^\/start(?:@\w+)?(?:\s+(\S+))?\s*$/.exec(message.text)
  if (!start) return
  const payload = start[1]

  if (!payload) {
    await send(env, chatId, 'Привет! Это бот приложения UseLog.\n\nНажми кнопку ниже, чтобы открыть приложение.')
    return
  }
  if (payload === 'r_off') {
    await env.DB.prepare('DELETE FROM reminders WHERE chat_id = ?1').bind(chatId).run()
    await send(env, chatId, 'Напоминания выключены.')
    return
  }
  if (!payload.startsWith('r_')) return

  const settings = parsePayload(payload)
  const next = settings && nextFire(Date.now(), settings.time, settings.days, settings.tz)
  if (!settings || !next) {
    await send(env, chatId, 'Не получилось прочитать настройки. Открой «Напоминания» в приложении и попробуй ещё раз.')
    return
  }
  await env.DB.prepare(
    `INSERT INTO reminders (chat_id, time, days, tz, next_fire, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT(chat_id) DO UPDATE SET time = ?2, days = ?3, tz = ?4, next_fire = ?5, updated_at = ?6`,
  )
    .bind(chatId, settings.time, settings.days, settings.tz, next, Math.floor(Date.now() / 1000))
    .run()
  await send(env, chatId, `Готово. Буду напоминать ${describeDays(settings.days)} в ${settings.time} (${settings.tz}).`)
}

async function sendDue(env) {
  const now = Date.now()
  const nowSeconds = Math.floor(now / 1000)
  const { results } = await env.DB.prepare(
    'SELECT chat_id, time, days, tz, next_fire FROM reminders WHERE next_fire <= ?1 ORDER BY next_fire LIMIT ?2',
  )
    .bind(nowSeconds, BATCH)
    .all()

  for (const row of results) {
    let delivered = { ok: true }
    if (nowSeconds - row.next_fire <= STALE_SECONDS) {
      delivered = await send(env, row.chat_id, 'Не забудь внести записи в UseLog.')
    }
    if (delivered.retryAfter) break // Telegram просит притормозить: остальным напомним в следующую минуту
    if (delivered.blocked) {
      // Человек заблокировал бота или удалил чат: расписание больше не нужно.
      await env.DB.prepare('DELETE FROM reminders WHERE chat_id = ?1').bind(row.chat_id).run()
      continue
    }
    const next = nextFire(now, row.time, row.days, row.tz)
    if (next) {
      await env.DB.prepare('UPDATE reminders SET next_fire = ?2 WHERE chat_id = ?1').bind(row.chat_id, next).run()
    } else {
      await env.DB.prepare('DELETE FROM reminders WHERE chat_id = ?1').bind(row.chat_id).run()
    }
  }
}

// Отправка сообщения с кнопкой, открывающей приложение.
async function send(env, chatId, text) {
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_markup: { inline_keyboard: [[{ text: 'Открыть', web_app: { url: env.APP_URL } }]] },
      }),
    })
    if (response.ok) return { ok: true }
    const body = await response.json().catch(() => ({}))
    return {
      ok: false,
      blocked: response.status === 403 || /chat not found|user is deactivated/i.test(body.description ?? ''),
      retryAfter: response.status === 429 ? (body.parameters?.retry_after ?? 1) : 0,
    }
  } catch (error) {
    console.error('sendMessage failed', error)
    return { ok: false, blocked: false, retryAfter: 0 }
  }
}
