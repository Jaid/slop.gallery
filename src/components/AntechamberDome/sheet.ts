import type {Point} from './drawing.ts'

/** The sheet the dome’s enamel is painted on, in meters: the shell unrolled over its bays, its margins, then a strip for the squared-off corners and the blades of the cupola. */
export const [span, paper] = [24, 6.5]
/** how high the shell is, along its curve */
export const height = 4.2
export const margin = 0.1
export const corner = 4.45
export const cornerScale = 0.6
export const bladeCenter = 8
export const bladeHeight = 1.7
/** where the shell’s point lies on the sheet */
export const mural = (x: number, y: number): Point => [x / span, (y + margin) / paper]
