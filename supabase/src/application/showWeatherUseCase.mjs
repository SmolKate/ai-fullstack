import { telegramApiClient } from '../adapters/telegramApiClient.mjs'
import { weatherApiClient } from '../adapters/weatherApiClient.mjs'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { showWeatherPresenter } from '../presentation/showWeatherPresenter.ts'

// Сценарий uc-show-weather: /weather <город> — текущая погода через WeatherAPI.

export const showWeatherUseCase = {
  async execute({ chatId, city }) {
    console.log('/weather', { city })
    if (!city) {
      await telegramApiClient.sendMessage(chatId, showWeatherPresenter.noCity())
      return
    }

    let weather
    try {
      weather = await weatherApiClient.getCurrentWeather(city)
    } catch (error) {
      console.error(error.message)
      await telegramApiClient.sendMessage(chatId, showWeatherPresenter.serviceError())
      return
    }

    if (!weather) {
      await telegramApiClient.sendMessage(chatId, showWeatherPresenter.notFound(city))
      return
    }

    await telegramApiClient.sendMessage(chatId, showWeatherPresenter.weather(weather))
  },
}
