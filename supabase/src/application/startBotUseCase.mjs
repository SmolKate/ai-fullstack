import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { startBotPresenter } from '../presentation/startBotPresenter.ts'

// Сценарий uc-start-bot: приветствие с именем из профиля или без него.

export const startBotUseCase = {
  async execute({ chatId, firstName }) {
    console.log('/start')
    await telegramApiClient.sendMessage(chatId, startBotPresenter.greeting(firstName))
  },
}
