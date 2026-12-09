// Все настройки бота, сгруппированные по сервисам. Секреты берём из окружения
// Supabase Edge Functions (`supabase secrets set ...`), в этом файле их нет.
// Один конфиг на все функции бота: и telegram-bot, и telegram-webhook.

export interface ServiceConfig {
  apiUrl: string
}

export interface TelegramConfig extends ServiceConfig {
  // Токен бота от @BotFather
  token: string
  // Публичный адрес функции-бота, на который Telegram будет присылать обновления
  webhookUrl: string
  // Секретное слово: уходит в Telegram как secret_token
  webhookSecret: string
}

export interface WeatherConfig extends ServiceConfig {
  apiKey: string
}

export interface Config {
  telegram: TelegramConfig
  weather: WeatherConfig
  frankfurter: ServiceConfig
  jokeApi: ServiceConfig
  dogApi: ServiceConfig
}

// Имена обязательных переменных окружения, которые не заданы
const missingEnv: string[] = []

// Читает обязательную переменную окружения; пустую запоминает для ошибки ниже.
// Пустая строка — заглушка: при пропуске ниже бросается исключение, и config не соберётся.
function requireEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) {
    missingEnv.push(name)
    return ''
  }
  return value
}

export const config: Config = {
  // Telegram Bot API
  telegram: {
    apiUrl: 'https://api.telegram.org',
    token: requireEnv('TELEGRAM_BOT_TOKEN'),
    webhookUrl: requireEnv('TELEGRAM_WEBHOOK_URL'),
    webhookSecret: requireEnv('TELEGRAM_WEBHOOK_SECRET'),
  },
  // WeatherAPI.com
  weather: {
    apiUrl: 'https://api.weatherapi.com/v1',
    apiKey: requireEnv('WEATHER_API_KEY'),
  },
  // Frankfurter, курсы валют
  frankfurter: {
    apiUrl: 'https://api.frankfurter.dev/v2',
  },
  // JokeAPI, шутки
  jokeApi: {
    apiUrl: 'https://v2.jokeapi.dev',
  },
  // Dog CEO API, фото собак
  dogApi: {
    apiUrl: 'https://dog.ceo/api',
  },
}

// Проверка при старте: без любой обязательной настройки бот не запускается.
// В ошибке только имена переменных, значения не выводим — там секреты
if (missingEnv.length > 0) {
  throw new Error(`Не заданы переменные окружения: ${missingEnv.join(', ')}`)
}
