/** Fixed rolls for one particle or strand. Nothing advances a random stream as the portal draws. */
export const roll = (index: number, salt: number) => {
  const hash = Math.sin(index * 17.153 + salt * 103.7) * 43_758.5453
  return hash - Math.floor(hash)
}
