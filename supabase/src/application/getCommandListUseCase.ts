import { telegramApiClient } from '../adapters/telegramApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { getCommandListPresenter } from '../presentation/getCommandListPresenter.ts'

// Сценарий uc-get-command-list: на всё непонятное — список команд.

export interface GetCommandListArgs {
  chatId: number
}

export const getCommandListUseCase = {
  async execute({ chatId }: GetCommandListArgs): Promise<void> {
    console.log('список команд')
    await telegramApiClient.sendMessage(chatId, getCommandListPresenter.commandList())
  },
}
