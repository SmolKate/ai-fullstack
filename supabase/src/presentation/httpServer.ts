import { telegramRouter } from './telegramRouter.ts'

// HTTP-часть edge-функции. По сравнению с ботом на Hono:
// - нет `new Hono()` и `@hono/node-server` — Supabase вызывает `fetch` сам;
// - нет `start()` и `setWebhook` при старте: у функции нет «запуска»,
//   вебхук регистрируется один раз вручную (см. подсказку ниже);
// - нет PORT и PUBLIC_URL: адрес функции выдаёт Supabase.

export const httpServer = {
  // Supabase передаёт сюда каждый запрос к функции /functions/v1/telegram-bot.
  async fetch(req: Request): Promise<Response> {
    // Telegram присылает только POST; GET удобен как проверка, что функция жива
    if (req.method === 'GET') {
      return Response.json({ ok: true, service: 'telegram-bot' })
    }
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    }

    return telegramRouter.handle(req)
  },
}

// Вебхук не регистрируется на старте (у edge-функции нет старта).
// После деплоя вызовите один раз функцию telegram-webhook:
// curl "https://<project-ref>.supabase.co/functions/v1/telegram-webhook"
