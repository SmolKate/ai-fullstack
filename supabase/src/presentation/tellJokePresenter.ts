// Тексты сценария uc-tell-joke. Только строит текст, ничего не отправляет.

export type Joke =
  | { type: 'single'; text: string }
  | { type: 'twopart'; setup: string; delivery: string }

export const tellJokePresenter = {
  // Подсказка формата команды
  hint: 'Формат: /joke или /joke <категория>\nНапример: /joke programming',

  // Шутку не переводим: она на языке источника (английском)
  joke(joke: Joke): string {
    if (joke.type === 'twopart') {
      // Завязка, пустая строка, развязка
      return `😄 ${joke.setup}\n\n${joke.delivery}`
    }
    return `😄 ${joke.text}`
  },

  badFormat(): string {
    return `🤔 Не понял запрос.\n${this.hint}`
  },

  notFound(category: string): string {
    return `❌ Не нашёл шуток в категории «${category}».\n${this.hint}`
  },

  serviceError(): string {
    return '⚠️ Сервис шуток сейчас недоступен, попробуй позже.'
  },
}
