// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { config } from "../../src/config.ts";

/**
 * Установка вебхука Telegram — вместо ручного curl.
 *
 *   GET https://<project-ref>.supabase.co/functions/v1/telegram-webhook
 *
 * Ни адрес, ни секрет, ни токен в запросе не передаются: всё берётся
 * из общего конфига supabase/src/config.ts (значения — из окружения Supabase).
 */

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method !== "GET") {
      return Response.json({ error: "Use GET" }, { status: 405 });
    }

    const { apiUrl, token, webhookUrl, webhookSecret } = config.telegram;

    const response = await fetch(`${apiUrl}/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: webhookUrl, secret_token: webhookSecret }),
    });
    const result = await response.json().catch(() => null) as
      | { ok?: boolean; description?: string }
      | null;

    if (!response.ok || !result?.ok) {
      return Response.json(
        {
          ok: false,
          error: "Telegram rejected setWebhook",
          description: result?.description ?? `HTTP ${response.status}`,
        },
        { status: 502 },
      );
    }

    return Response.json({
      ok: true,
      webhook: webhookUrl,
      description: result.description ?? "Webhook was set",
    });
  },
};
