import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
import { frankfurterApiClient } from '../adapters/frankfurterApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { convertCurrencyPresenter } from '../presentation/convertCurrencyPresenter.ts'
import { parseAmount, isCurrencyCode } from './helpers.mjs'

// Сценарий uc-convert-currency: /convert <сумма> <из валюты> <в валюту> по курсу Frankfurter.

export const convertCurrencyUseCase = {
  // amount, from, to приходят текстом, как их написал пользователь
  async execute({ chatId, amount: amountText, from: fromText, to: toText }) {
    console.log('/convert', { amount: amountText, from: fromText, to: toText })
    const amount = parseAmount(amountText)
    const from = fromText.toUpperCase()
    const to = toText.toUpperCase()
    if (amount === null || !isCurrencyCode(from) || !isCurrencyCode(to)) {
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.badFormat())
      return
    }

    let found
    try {
      found = await frankfurterApiClient.getRate(from, to)
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.serviceError())
      return
    }

    if (found.invalidCurrency) {
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.notFound(found.invalidCurrency))
      return
    }

    const result = amount * found.rate
    const text = convertCurrencyPresenter.result({ amount, from, to, result, rate: found.rate, date: found.date })
    await telegramApiClient.sendMessage(chatId, text)
  },
}
