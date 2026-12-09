import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
import { jokeApiClient } from '../adapters/jokeApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { jokeCategoriesPresenter } from '../presentation/jokeCategoriesPresenter.ts'

// Сценарий uc-joke-categories: /joke_categories — категории шуток через JokeAPI.

export const jokeCategoriesUseCase = {
  // Категории, которые не показываем: в безопасном режиме шуток в них нет
  hiddenCategories: ['Dark'],

  async execute({ chatId }) {
    console.log('/joke_categories')

    let categories
    try {
      categories = await jokeApiClient.getCategories()
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, jokeCategoriesPresenter.serviceError())
      return
    }

    // Скрытые категории отбрасываем: /joke с ними всё равно не найдёт шутку
    const visibleCategories = categories.filter((category) => !this.hiddenCategories.includes(category))
    await telegramApiClient.sendMessage(chatId, jokeCategoriesPresenter.categories(visibleCategories))
  },
}
