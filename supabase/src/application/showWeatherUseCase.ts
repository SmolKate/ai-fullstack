import { telegramApiClient } from '../adapters/telegramApiClient.ts'
import { weatherApiClient, type Weather } from '../adapters/weatherApiClient.ts'
// Исключение из правила слоёв: тексты ответов берём прямо из presentation
import { showWeatherPresenter } from '../presentation/showWeatherPresenter.ts'

// Сценарий uc-show-weather: /weather <город> — текущая погода через WeatherAPI.

export interface ShowWeatherArgs {
  chatId: number
  city: string
}

export const showWeatherUseCase = {
  async execute({ chatId, city }: ShowWeatherArgs): Promise<void> {
    console.log('/weather', { city })
    if (!city) {
      await telegramApiClient.sendMessage(chatId, showWeatherPresenter.noCity())
      return
    }

    let weather: Weather | null
    try {
      weather = await weatherApiClient.getCurrentWeather(city)
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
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
