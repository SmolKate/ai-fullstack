import { config } from '../config.ts'

// Клиент Telegram Bot API: только HTTP-запросы, без логики бота.
// setWebhook убран: у edge-функции нет старта, вебхук регистрируется функцией telegram-webhook.

export const telegramApiClient = {
  apiUrl: `${config.telegram.apiUrl}/bot${config.telegram.token}`,

  async sendMessage(chatId: number, text: string): Promise<void> {
    await fetch(`${this.apiUrl}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    })
  },

  // Фото картинкой по адресу; скачивает его сам Telegram.
  // Telegram отклонил отправку — исключение, чтобы сценарий мог ответить текстом.
  async sendPhoto(chatId: number, photoUrl: string): Promise<void> {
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
