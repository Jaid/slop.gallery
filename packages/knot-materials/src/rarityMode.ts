/** Whether Knottingham selects and orders its Knots by rarity (`?rarity=true|false`), as it does by default. */
export default function parseRarityMode(search = '') {
  const queryParameters = new URLSearchParams(search)
  const value = queryParameters.get('rarity') ?? 'true'
  if (value !== 'true' && value !== 'false') {
    throw new Error('Knot rarity URL parameter must be true or false.')
  }
  return value === 'true'
}
