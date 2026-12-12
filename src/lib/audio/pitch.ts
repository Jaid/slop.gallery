/** The frequency in hertz of a MIDI note, 69 being the A at 440 Hz and 60 middle C. */
export const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** The frequency `cents` hundredths of a semitone above `frequency`, or below where negative. */
export const detuned = (frequency: number, cents: number) => frequency * 2 ** (cents / 1200)
