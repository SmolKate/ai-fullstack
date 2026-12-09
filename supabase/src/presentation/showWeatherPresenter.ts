// Тексты сценария uc-show-weather. Только строит текст, ничего не отправляет.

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

export const showWeatherPresenter = {
  // Подсказка формата команды
  hint: 'Формат: /weather <город>\nНапример: /weather Минск',

  weather(weather: Weather): string {
    return [
      `🌤 ${weather.city}, ${weather.country} (${weather.localtime})`,
      `${weather.condition}, ${weather.temperature}°C (ощущается как ${weather.feelsLike}°C)`,
      `Ветер ${weather.windKph} км/ч, влажность ${weather.humidity}%`,
    ].join('\n')
  },

  noCity(): string {
    return `🤔 Не указан город.\n${this.hint}`
  },

  notFound(city: string): string {
    return `❌ Не нашёл город «${city}».\n${this.hint}`
  },

  serviceError(): string {
    return '⚠️ Сервис погоды сейчас недоступен, попробуй позже.'
  },
}
