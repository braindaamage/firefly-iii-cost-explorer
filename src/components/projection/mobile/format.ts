/** `1234.5` → `€1.2k`, `-80` → `-€80`: compact amount for the month chips. */
export function formatCompact(amount: number, currencyCode: string): string {
  const symbol =
    new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode })
      .formatToParts(0)
      .find((p) => p.type === 'currency')?.value ?? ''
  const abs = Math.abs(amount)
  const body = abs >= 1000 ? `${(abs / 1000).toFixed(1)}k` : String(Math.round(abs))
  return `${amount < 0 && Math.round(abs * 10) > 0 ? '-' : ''}${symbol}${body}`
}
