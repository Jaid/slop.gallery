/** A number from 0 to 1 that looks random but never changes, for scattering the pieces of a frame and telling them apart. */
export default function scatter(index: number, salt = 0) {
  const value = Math.sin(index * 127.1 + salt * 311.7 + 0.37) * 43_758.5453
  return value - Math.floor(value)
}
