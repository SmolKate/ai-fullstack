import { telegramApiClient } from '../adapters/telegramApiClient.ts'
import { jokeApiClient, type Joke } from '../adapters/jokeApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { tellJokePresenter } from '../presentation/tellJokePresenter.ts'

// Сценарий uc-tell-joke: /joke [категория] — случайная безопасная шутка через JokeAPI.

export interface TellJokeArgs {
  chatId: number
  // args — слова после команды: [] или ['programming']
  args: string[]
}

export const tellJokeUseCase = {
  async execute({ chatId, args }: TellJokeArgs): Promise<void> {
    const [category] = args
    console.log('/joke', { category })
    // Категория — одно слово; лишние слова — неверный формат
    if (args.length > 1) {
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.badFormat())
      return
    }

    let joke: Joke | null
    try {
      joke = await jokeApiClient.getJoke(category)
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.serviceError())
      return
    }

    if (!joke) {
      await telegramApiClient.sendMessage(chatId, tellJokePresenter.notFound(category ?? 'Any'))
      return
    }

    await telegramApiClient.sendMessage(chatId, tellJokePresenter.joke(joke))
  },
}
