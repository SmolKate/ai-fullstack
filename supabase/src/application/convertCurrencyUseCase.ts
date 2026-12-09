import { telegramApiClient } from '../adapters/telegramApiClient.ts'
import { frankfurterApiClient, type RateLookup } from '../adapters/frankfurterApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { convertCurrencyPresenter } from '../presentation/convertCurrencyPresenter.ts'
import { parseAmount, isCurrencyCode } from './helpers.ts'

// Сценарий uc-convert-currency: /convert <сумма> <из валюты> <в валюту> по курсу Frankfurter.

export interface ConvertCurrencyArgs {
  chatId: number
  // amount, from, to приходят текстом, как их написал пользователь
  amount: string
  from: string
  to: string
}

export const convertCurrencyUseCase = {
  async execute({ chatId, amount: amountText, from: fromText, to: toText }: ConvertCurrencyArgs): Promise<void> {
    console.log('/convert', { amount: amountText, from: fromText, to: toText })
    const amount = parseAmount(amountText)
    const from = fromText.toUpperCase()
    const to = toText.toUpperCase()
    if (amount === null || !isCurrencyCode(from) || !isCurrencyCode(to)) {
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.badFormat())
      return
    }

    let found: RateLookup
    try {
      found = await frankfurterApiClient.getRate(from, to)
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.serviceError())
      return
    }

    if ('invalidCurrency' in found) {
      await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.notFound(found.invalidCurrency))
      return
    }

    const result = amount * found.rate
    const text = convertCurrencyPresenter.result({ amount, from, to, result, rate: found.rate, date: found.date })
    await telegramApiClient.sendMessage(chatId, text)
  },
}
