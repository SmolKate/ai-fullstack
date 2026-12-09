import { telegramApiClient } from '../adapters/telegramApiClient.ts'
import { dogApiClient } from '../adapters/dogApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { showDogPhotoPresenter } from '../presentation/showDogPhotoPresenter.ts'

// Сценарий uc-show-dog-photo: /dog — случайное фото собаки через Dog CEO API.

export interface ShowDogPhotoArgs {
  chatId: number
}

export const showDogPhotoUseCase = {
  async execute({ chatId }: ShowDogPhotoArgs): Promise<void> {
    console.log('/dog')

    let photoUrl: string
    try {
      photoUrl = await dogApiClient.getRandomImageUrl()
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      await telegramApiClient.sendMessage(chatId, showDogPhotoPresenter.serviceError())
      return
    }

    // Фото картинкой, без подписи. Telegram не смог отправить — отвечаем текстом
    try {
      await telegramApiClient.sendPhoto(chatId, photoUrl)
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      await telegramApiClient.sendMessage(chatId, showDogPhotoPresenter.sendError())
    }
  },
}
