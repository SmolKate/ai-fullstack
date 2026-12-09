import { telegramApiClient } from '../adapters/telegramApiClient.ts'
import { jokeApiClient } from '../adapters/jokeApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { jokeCategoriesPresenter } from '../presentation/jokeCategoriesPresenter.ts'

// Сценарий uc-joke-categories: /joke_categories — категории шуток через JokeAPI.

export interface JokeCategoriesArgs {
  chatId: number
}

export const jokeCategoriesUseCase = {
  // Категории, которые не показываем: в безопасном режиме шуток в них нет
  hiddenCategories: ['Dark'],

  async execute({ chatId }: JokeCategoriesArgs): Promise<void> {
    console.log('/joke_categories')

    let categories: string[]
    try {
      categories = await jokeApiClient.getCategories()
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      await telegramApiClient.sendMessage(chatId, jokeCategoriesPresenter.serviceError())
      return
    }

    // Скрытые категории отбрасываем: /joke с ними всё равно не найдёт шутку
    const visibleCategories = categories.filter(
      (category) => !this.hiddenCategories.includes(category),
    )
    await telegramApiClient.sendMessage(chatId, jokeCategoriesPresenter.categories(visibleCategories))
  },
}
