// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { httpServer } from "../../src/presentation/httpServer.ts";

/**
 * Секреты (supabase secrets set ...):
 *   TELEGRAM_BOT_TOKEN       - токен от @BotFather
 *   TELEGRAM_WEBHOOK_SECRET  - секретное слово: им подписан вебхук,
 *                              проверяется заголовок X-Telegram-Bot-Api-Secret-Token
 *   TELEGRAM_WEBHOOK_URL     - публичный адрес этой функции (нужен telegram-webhook)
 *   WEATHER_API_KEY          - ключ WeatherAPI.com
 *
 * Все они читаются в общем supabase/src/config.ts.
 * Вебхук регистрируется функцией telegram-webhook — см. supabase/functions/telegram-webhook.
 */
export default {
  fetch: (req: Request): Promise<Response> => httpServer.fetch(req),
};
