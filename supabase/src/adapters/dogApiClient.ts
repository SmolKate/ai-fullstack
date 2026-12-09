import { config } from '../config.ts'

// Клиент Dog CEO API: только HTTP-запросы, без логики бота.

export const dogApiClient = {
  apiUrl: config.dogApi.apiUrl,

  // Адрес случайного фото собаки. Любая ошибка — исключение.
  async getRandomImageUrl(): Promise<string> {
    const response = await fetch(`${this.apiUrl}/breeds/image/random`)
    const result = await response.json()

    // При успехе status — "success", message — адрес картинки
    if (
      result?.status !== 'success' ||
      typeof result?.message !== 'string' ||
      !result.message.startsWith('https://')
    ) {
      throw new Error(`Dog CEO API: неожиданный ответ (HTTP ${response.status})`)
    }
    return result.message
  },
}
