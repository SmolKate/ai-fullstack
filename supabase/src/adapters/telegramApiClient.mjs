import { config } from '../config.ts'

// Клиент Telegram Bot API: только HTTP-запросы, без логики бота.

// setWebhook убран: у edge-функции нет старта, вебхук регистрируется один раз
// после деплоя вызовом Telegram API (см. presentation/httpServer.ts).
export const telegramApiClient = {
  apiUrl: `${config.telegram.apiUrl}/bot${config.telegram.token}`,

  async sendMessage(chatId, text) {
    await fetch(`${this.apiUrl}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    })
  },

  // Фото картинкой по адресу; скачивает его сам Telegram.
  // Telegram отклонил отправку — исключение, чтобы сценарий мог ответить текстом.
  async sendPhoto(chatId, photoUrl) {
    const response = await fetch(`${this.apiUrl}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, photo: photoUrl }),
    })
    const result = await response.json()
    if (!result.ok) {
      throw new Error(`Telegram sendPhoto: ${result.description}`)
    }
  },
}
