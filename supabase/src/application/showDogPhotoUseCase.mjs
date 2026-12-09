import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
import { dogApiClient } from '../adapters/dogApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { showDogPhotoPresenter } from '../presentation/showDogPhotoPresenter.ts'

// Сценарий uc-show-dog-photo: /dog — случайное фото собаки через Dog CEO API.

export const showDogPhotoUseCase = {
  async execute({ chatId }) {
    console.log('/dog')

    let photoUrl
    try {
      photoUrl = await dogApiClient.getRandomImageUrl()
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, showDogPhotoPresenter.serviceError())
      return
    }

    // Фото картинкой, без подписи. Telegram не смог отправить — отвечаем текстом
    try {
      await telegramApiClient.sendPhoto(chatId, photoUrl)
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, showDogPhotoPresenter.sendError())
    }
  },
}
