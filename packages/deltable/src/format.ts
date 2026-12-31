const counts = new Intl.NumberFormat('en-US', {
  maximumSignificantDigits: 21,
  useGrouping: 'min2',
})

/** a number with a real minus, its thousands split by narrow no-break spaces from 10 000 on */
export const formatCount = (count: number) => `${count < 0 ? '−' : ''}${counts.format(Math.abs(count)).replaceAll(',', '\u{202F}')}`

/** a change of a count, signed with a real minus, and empty for none */
export const formatDelta = (delta: number) => {
  if (delta === 0) {
    return ''
  }
  return `${delta > 0 ? '+' : '−'}${formatCount(Math.abs(delta))}`
}
