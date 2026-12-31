/** The frequency nearest to `frequency` that goes through whole cycles in `length` samples, so a tone of it comes back to where it began. */
export default function tune(frequency: number, length: number, sampleRate: number) {
  return Math.max(1, Math.round(frequency * length / sampleRate)) * sampleRate / length
}
