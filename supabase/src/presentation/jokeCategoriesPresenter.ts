// Тексты сценария uc-joke-categories. Только строит текст, ничего не отправляет.

export const jokeCategoriesPresenter = {
  // Подсказка формата команды
  hint: 'Формат: /joke <категория>\nНапример: /joke programming',

  // Названия категорий не переводим: их же передают команде /joke
  categories(categories: string[]): string {
    const lines = categories.map((category) => `• ${category}`)
    return ['🎭 Категории шуток:', ...lines, '', this.hint].join('\n')
  },

  serviceError(): string {
    return '⚠️ Сервис шуток сейчас недоступен, попробуй позже.'
  },
}
