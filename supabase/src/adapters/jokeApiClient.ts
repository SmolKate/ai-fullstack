import { config } from '../config.ts'

// Клиент JokeAPI: только HTTP-запросы, без логики бота.

// Два вида шуток: из одной части и из двух (завязка и развязка)
export type Joke =
  | { type: 'single'; text: string }
  | { type: 'twopart'; setup: string; delivery: string }

export const jokeApiClient = {
  apiUrl: config.jokeApi.apiUrl,
  // Код ошибки JokeAPI «шуток не найдено»: неизвестная категория или в ней нет безопасных шуток
  notFoundCode: 106,

  // Случайная безопасная шутка. Без категории — из любой.
  // Шуток не найдено — null, другие ошибки — исключение.
  async getJoke(category = 'Any'): Promise<Joke | null> {
    // Регистр категории сервису не важен; спецсимволы экранируем, чтобы не сломать адрес
    const response = await fetch(`${this.apiUrl}/joke/${encodeURIComponent(category)}?safe-mode`)
    const result = await response.json()

    if (result?.error && result.code === this.notFoundCode) {
      return null
    }
    if (result?.error || !response.ok) {
      throw new Error(`JokeAPI: ${result?.message ?? response.status}`)
    }

    // Ответ не того формата — ошибка сервиса, иначе в ответе будет undefined
    if (result?.type === 'single' && this.isText(result.joke)) {
      return { type: 'single', text: result.joke }
    }
    if (
      result?.type === 'twopart' &&
      this.isText(result.setup) &&
      this.isText(result.delivery)
    ) {
      return { type: 'twopart', setup: result.setup, delivery: result.delivery }
    }
    throw new Error('JokeAPI: неожиданный формат ответа')
  },

  // Категории шуток: список названий, включая Any и служебные с шутками вне безопасного режима.
  // Любая ошибка — исключение.
  async getCategories(): Promise<string[]> {
    const response = await fetch(`${this.apiUrl}/categories`)
    const result = await response.json()

    if (result?.error || !response.ok) {
      throw new Error(`JokeAPI: ${result?.message ?? response.status}`)
    }

    // Непустой список непустых строк, иначе в ответе будет пустота
    const categories: unknown = result?.categories
    if (
      !Array.isArray(categories) ||
      categories.length === 0 ||
      !categories.every((category) => this.isText(category))
    ) {
      throw new Error('JokeAPI: неожиданный формат ответа')
    }
    return categories as string[]
  },

  // Непустая строка
  isText(value: unknown): value is string {
    return typeof value === 'string' && value.trim() !== ''
  },
}
