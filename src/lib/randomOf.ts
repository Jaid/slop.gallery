/**
 * A number from 0 to 1 that looks random but is always the same for `index`, whatever was asked for before, so pieces keep their place and shape. Every `salt` gives the pieces another such number, for another of their traits. Salts start at 1, as index 0 with salt 0 gives exactly 0.
 *
 * Approved designs are built on its numbers, so another formula would rearrange them all.
 */
export default function randomOf(index: number, salt = 1) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
