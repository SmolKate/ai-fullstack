// Чистые функции для оформления ответов.

// Число до 4 знаков после точки, тысячи через запятую: 1152.37512 → "1,152.3751".
export function formatNumber(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 4 })
}
