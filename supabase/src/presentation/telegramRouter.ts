import { config } from '../config.ts'
import { startBotUseCase } from '../application/startBotUseCase.mjs'
import { getCommandListUseCase } from '../application/getCommandListUseCase.mjs'
import { convertCurrencyUseCase } from '../application/convertCurrencyUseCase.mjs'
import { showWeatherUseCase } from '../application/showWeatherUseCase.mjs'
import { tellJokeUseCase } from '../application/tellJokeUseCase.mjs'
import { jokeCategoriesUseCase } from '../application/jokeCategoriesUseCase.mjs'
import { showDogPhotoUseCase } from '../application/showDogPhotoUseCase.mjs'

// Обработчик вебхука Telegram: раньше это были маршруты Hono, теперь — обычный fetch.
// Здесь нет ни Hono, ни node-server: Supabase сам вызывает `fetch` у edge-функции.

export interface TelegramMessage {
  message_id: number
  chat: { id: number }
  text?: string
  from?: { first_name?: string }
}

export interface TelegramUpdate {
  update_id?: number
  message?: TelegramMessage
}

export const telegramRouter = {
  // Секрет вебхука из общего конфига. Значение передаётся в `secret_token`
  // функцией telegram-webhook, а Telegram присылает его в заголовке каждого запроса.
  webhookSecret: config.telegram.webhookSecret,

  // Обрабатывает обновление от Telegram. Telegram ждёт быстрый 2xx.
  async handle(req: Request): Promise<Response> {
    // Чужой запрос без верного секрета — делаем вид, что адреса нет
    if (req.headers.get('x-telegram-bot-api-secret-token') !== this.webhookSecret) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    let update: TelegramUpdate
    try {
      update = await req.json()
    } catch {
      return Response.json({ error: 'invalid JSON body' }, { status: 400 })
    }

    // Обновление без нового сообщения (например, отредактированное) — без ответа
    if (update.message) {
      try {
        await this.handleMessage(update.message)
      } catch (error) {
        // Ошибка не должна ронять бота: Telegram иначе пришлёт сообщение повторно
        console.error(error instanceof Error ? error.message : error)
      }
    }
    return Response.json({ ok: true })
  },

  // Выделяет команду и аргументы и вызывает нужный сценарий
  async handleMessage(message: TelegramMessage): Promise<void> {
    const chatId = message.chat.id
    // Стикер, фото — текста нет, отвечаем списком команд
    const text = message.text ?? ''

    // Делим текст на слова, лишние пробелы отбрасываем
    const [firstWord = '', ...args] = text.trim().split(/\s+/)
    // Регистр не важен, упоминание бота отбрасываем: "/Convert@my_bot" → "/convert"
    const command = firstWord.split('@')[0].toLowerCase()

    if (command === '/start') {
      await startBotUseCase.execute({ chatId, firstName: message.from?.first_name })
    } else if (command === '/convert') {
      // Лишние слова попадут в «в валюту» и не пройдут проверку формата
      const [amount = '', from = '', ...to] = args
      await convertCurrencyUseCase.execute({ chatId, amount, from, to: to.join(' ') })
    } else if (command === '/weather') {
      // Город может быть из нескольких слов: "Нижний Новгород"
      await showWeatherUseCase.execute({ chatId, city: args.join(' ') })
    } else if (command === '/joke') {
      // Формат (одно слово или ничего) проверяет сам сценарий
      await tellJokeUseCase.execute({ chatId, args })
    } else if (command === '/joke_categories') {
      // Слова после команды игнорируются
      await jokeCategoriesUseCase.execute({ chatId })
    } else if (command === '/dog') {
      // Слова после команды игнорируются
      await showDogPhotoUseCase.execute({ chatId })
    } else {
      await getCommandListUseCase.execute({ chatId })
    }
  },
}
