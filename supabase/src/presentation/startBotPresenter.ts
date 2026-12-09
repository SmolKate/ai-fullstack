// Тексты сценария uc-start-bot. Только строит текст, ничего не отправляет.

export const startBotPresenter = {
  // Приветствие — с именем из профиля или без
  greeting(firstName?: string): string {
    const greeting = firstName ? `👋 Привет, ${firstName}!` : '👋 Привет!'
    return [
      `${greeting} Я умею конвертировать валюты, показывать погоду, шутить и присылать фото собак.`,
      'Попробуй, например:',
      '/convert 100 USD EUR',
      '/weather Минск',
      '/joke programming',
      '/dog',
    ].join('\n')
  },
}
