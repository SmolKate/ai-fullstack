import { config } from '../config.ts'

// Клиент Frankfurter: курсы валют, только HTTP-запросы, без логики бота.

export const frankfurterApiClient = {
  apiUrl: config.frankfurter.apiUrl,
  // Код ответа «неизвестная валюта»
  invalidCurrencyStatus: 422,

  // Курс from → to: сколько to дают за 1 from.
  // Неизвестная валюта — { invalidCurrency: 'XXX' }, другие ошибки — исключение.
  async getRate(from, to) {
    const response = await fetch(`${this.apiUrl}/rate/${encodeURIComponent(from)}/${encodeURIComponent(to)}`)

    if (response.status === this.invalidCurrencyStatus) {
      // Ответ: { "message": "invalid currency: XXX" }
      const result = await response.json()
      return { invalidCurrency: result.message.replace('invalid currency:', '').trim() }
    }
    if (!response.ok) {
      throw new Error(`Frankfurter: HTTP ${response.status}`)
    }

    // Ответ: { "date": "2026-11-10", "base": "USD", "quote": "EUR", "rate": 0.89318 }
    const result = await response.json()
    // Ответ не того формата — считаем ошибкой сервиса, иначе в ответе будет NaN или undefined
    if (!Number.isFinite(result?.rate) || result.rate <= 0 || typeof result.date !== 'string') {
      throw new Error('Frankfurter: неожиданный формат ответа')
    }
    return { rate: result.rate, date: result.date }
  },
}
