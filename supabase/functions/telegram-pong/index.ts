// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

/**
 * Telegram webhook: simple ping-pong of the received text.
 *
 * 1. Receives a Telegram update (POST from Telegram).
 * 2. Answers `200 OK` right away, so Telegram does not retry.
 * 3. In the background: replies with the same text, then repeats it
 *    after 15 seconds.
 *
 * Environment:
 *   TELEGRAM_BOT_TOKEN - required, token from @BotFather
 */

const TELEGRAM_API = "https://api.telegram.org";
const REPEAT_DELAY_MS = 15_000;

interface TelegramMessage {
  message_id: number;
  chat: { id: number };
  text?: string;
  caption?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function botToken(): string {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  return token;
}

/** Sends a text message, optionally as a reply to `replyToMessageId`. */
async function sendMessage(
  chatId: number,
  text: string,
  replyToMessageId?: number,
): Promise<void> {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text: text.slice(0, 4096), // Telegram text limit
  };
  if (replyToMessageId !== undefined) {
    payload.reply_parameters = { message_id: replyToMessageId };
  }

  const res = await fetch(`${TELEGRAM_API}/bot${botToken()}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null) as
    | { ok?: boolean; description?: string }
    | null;

  if (!res.ok || !data?.ok) {
    throw new Error(
      `Telegram sendMessage failed: ${res.status} ${data?.description ?? "no description"}`,
    );
  }
}

/** Text to echo: message text, or caption for media messages. */
function echoText(message: TelegramMessage): string {
  const text = message.text ?? message.caption;
  return text?.trim() ? text : "(сообщение без текста)";
}

/**
 * Runs a task after the response has been sent.
 * Supabase's runtime provides `EdgeRuntime.waitUntil`; plain Deno does not,
 * so fall back to a detached promise for local runs.
 */
function runInBackground(task: Promise<unknown>): void {
  const runtime = (globalThis as {
    EdgeRuntime?: { waitUntil(promise: Promise<unknown>): void };
  }).EdgeRuntime;

  if (runtime?.waitUntil) {
    runtime.waitUntil(task);
    return;
  }
  task.catch((error) => console.error("[telegram-pong] background task failed:", error));
}

/** Replies immediately, then repeats the same text after the delay. */
async function pingPong(message: TelegramMessage): Promise<void> {
  const chatId = message.chat.id;
  const text = echoText(message);
  // A bit of emotion: the echo is wrapped in an emoji on both sides.
  const excited = `🏓 ${text} 🏓`;

  try {
    await sendMessage(chatId, excited, message.message_id);
  } catch (error) {
    console.error("[telegram-pong] first sendMessage failed:", error);
  }

  await sleep(REPEAT_DELAY_MS);

  try {
    await sendMessage(chatId, excited);
  } catch (error) {
    console.error("[telegram-pong] repeated sendMessage failed:", error);
  }
}

export default {
  fetch: withSupabase({ auth: "none" }, async (req) => {
    if (req.method !== "POST") {
      return Response.json(
        { error: "Use POST — this endpoint is a Telegram webhook" },
        { status: 405 },
      );
    }

    let update: TelegramUpdate;
    try {
      update = await req.json();
    } catch {
      return Response.json({ error: "invalid JSON body" }, { status: 400 });
    }

    const message = update.message;
    if (!message) {
      return Response.json({ ok: true, skipped: "update has no message" });
    }

    // Answer Telegram immediately, do the sending in the background.
    runInBackground(pingPong(message));
    return Response.json({ ok: true, chat_id: message.chat.id });
  }),
};
