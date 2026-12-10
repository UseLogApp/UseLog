-- В базе хранится только расписание: кому и когда напомнить. Записей журнала здесь нет.
CREATE TABLE IF NOT EXISTS reminders (
  chat_id    INTEGER PRIMARY KEY,   -- номер чата в Telegram (его бот получает сам, когда человек нажал «Старт»)
  time       TEXT    NOT NULL,      -- «ЧЧ:ММ» по местному времени человека
  days       TEXT    NOT NULL,      -- 7 символов 0/1, с понедельника по воскресенье
  tz         TEXT    NOT NULL,      -- часовой пояс, например Europe/Moscow
  next_fire  INTEGER NOT NULL,      -- когда отправить в следующий раз (Unix-время, секунды, UTC)
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reminders_next ON reminders(next_fire);
