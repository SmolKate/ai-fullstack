import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { getCommandListPresenter } from '../presentation/getCommandListPresenter.ts'

// Сценарий uc-get-command-list: на всё непонятное — список команд.

export const getCommandListUseCase = {
  async execute({ chatId }) {
    console.log('список команд')
    await telegramApiClient.sendMessage(chatId, getCommandListPresenter.commandList())
  },
}
