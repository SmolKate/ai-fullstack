import { formatNumber } from './helpers.ts'

// Тексты сценария uc-convert-currency. Только строит текст, ничего не отправляет.

export interface ConvertCurrencyResult {
  amount: number
  from: string
  to: string
  result: number
  rate: number
  date: string
}

export const convertCurrencyPresenter = {
  // Подсказка формата команды
  hint: 'Формат: /convert <сумма> <из валюты> <в валюту>\nНапример: /convert 100 USD EUR',

  result({ amount, from, to, result, rate, date }: ConvertCurrencyResult): string {
    return [
      `💱 ${formatNumber(amount)} ${from} = ${formatNumber(result)} ${to}`,
      `Курс на ${date}: 1 ${from} = ${rate} ${to}`,
    ].join('\n')
  },

  badFormat(): string {
    return `🤔 Не понял запрос.\n${this.hint}`
  },

  notFound(currency: string): string {
    return `❌ Не знаю такую валюту (${currency}).\n${this.hint}`
  },

  serviceError(): string {
    return '⚠️ Сервис курсов сейчас недоступен, попробуй позже.'
  },
}
