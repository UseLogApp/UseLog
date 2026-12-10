# UseLog

Личный журнал для самонаблюдения и учёта приёма веществ: Telegram Mini App.
Локальное хранение, нейтральный подход, контроль над собственными данными.

- React + TypeScript + Vite
- все данные хранятся в браузере устройства (localStorage), без аккаунтов и аналитики
- публикация на GitHub Pages через GitHub Actions (`.github/workflows/deploy.yml`)
- необязательные напоминания от бота: папка [`reminder-bot`](reminder-bot/README.md) (Cloudflare Worker)

## Разработка

```
npm install
npm run dev      # запуск для разработки
npm run build    # production-сборка в dist/
npm run lint     # проверка кода
```

Перед публикацией проверь `BOT_USERNAME` в `src/reminders.ts` (имя бота без `@`) и контактную почту в `src/SupportPages.tsx`.
