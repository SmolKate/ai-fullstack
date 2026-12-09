import { config } from '../config.ts'

// Клиент WeatherAPI.com: только HTTP-запросы, без логики бота.

export interface Weather {
  city: string
  country: string
  localtime: string
  condition: string
  temperature: number
  feelsLike: number
  humidity: number
  windKph: number
}

export const weatherApiClient = {
  apiUrl: config.weather.apiUrl,
  // Ключ из config.ts (значение в секретах); в лог не пишем
  apiKey: config.weather.apiKey,
  // Код ошибки WeatherAPI «город не найден»
  notFoundCode: 1006,

  // Текущая погода в городе. Город не найден — null, другие ошибки — исключение.
  async getCurrentWeather(city: string): Promise<Weather | null> {
    const params = new URLSearchParams({ key: this.apiKey, q: city, lang: 'ru' })
    const response = await fetch(`${this.apiUrl}/current.json?${params}`)
    const result = await response.json()

    if (result?.error?.code === this.notFoundCode) {
      return null
    }
    if (result?.error) {
      throw new Error(`WeatherAPI: ${result.error.message}`)
    }

    const weather: Partial<Weather> = {
      city: result?.location?.name,
      country: result?.location?.country,
      // Местное время в городе: "2026-11-11 14:30"
      localtime: result?.location?.localtime,
      condition: result?.current?.condition?.text,
      temperature: result?.current?.temp_c,
      feelsLike: result?.current?.feelslike_c,
      humidity: result?.current?.humidity,
      windKph: result?.current?.wind_kph,
    }
    // Ответ не того формата — считаем ошибкой сервиса, иначе в ответе будет undefined
    if (!this.isValidWeather(weather)) {
      throw new Error('WeatherAPI: неожиданный формат ответа')
    }
    return weather
  },

  // Текстовые поля — строки, числовые — конечные числа
  isValidWeather(weather: Partial<Weather>): weather is Weather {
    const texts = [weather.city, weather.country, weather.localtime, weather.condition]
    const numbers = [weather.temperature, weather.feelsLike, weather.humidity, weather.windKph]
    return texts.every((value) => typeof value === 'string') &&
      numbers.every((value) => typeof value === 'number' && Number.isFinite(value))
  },
}
