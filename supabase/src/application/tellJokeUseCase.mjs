import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
import { jokeApiClient } from '../adapters/jokeApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { tellJokePresenter } from '../presentation/tellJokePresenter.ts'

// Сценарий uc-tell-joke: /joke [категория] — случайная безопасная шутка через JokeAPI.

export const tellJokeUseCase = {
  // args — слова после команды: [] или ['programming']
  async execute({ chatId, args }) {
    const [category] = args
    console.log('/joke', { category })
    // Категория — одно слово; лишние слова — неверный формат
    if (args.length > 1) {
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.badFormat())
      return
    }

    let joke
    try {
      joke = await jokeApiClient.getJoke(category)
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.serviceError())
      return
    }

    if (!joke) {
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.notFound(category))
      return
    }

    await telegramApiClient.sendMessage(chatId, tellJokePresenter.joke(joke))
  },
}
