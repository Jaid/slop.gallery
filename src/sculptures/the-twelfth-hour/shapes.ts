const {abs, exp, sign} = Math

export const tau = 2 * Math.PI
/** left and right as the visitor sees them from the entrance */
export const sides = [-1, 1] as const
export type Side = typeof sides[number]
/** a round hump, 1 in its middle and all but gone at a distance of 2 */
export const bump = (x: number) => exp(-(x * x))
/** A power that keeps the sign. Below 1, it makes a circle fuller, toward a rectangle. */
export const power = (x: number, exponent: number) => sign(x) * abs(x) ** exponent
