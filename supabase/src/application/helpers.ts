// Чистые функции для разбора аргументов команд.

// Строка в положительное число: "100", "10.5", "10,5". Иначе — null.
export function parseAmount(value: string): number | null {
  if (!/^\d+([.,]\d+)?$/.test(value)) {
    return null
  }
  const amount = Number(value.replace(',', '.'))
  return amount > 0 ? amount : null
}

// Код валюты из трёх латинских букв: "USD", "eur".
export function isCurrencyCode(value: string): boolean {
  return /^[a-z]{3}$/i.test(value)
}
