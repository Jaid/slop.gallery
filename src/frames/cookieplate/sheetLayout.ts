/** how many texels a cookie is painted on, a side */
export const cookieTexels = 288
/** how many units those texels span, a cookie being one unit long */
export const cookieSpan = 1.16
/** the steepest slope the relief of a sheet holds, in height per way */
export const steepest = 2.2

/** How many cookies lie side by side on a sheet of `count`, and in how many rows. */
export function sheetLayout(count: number) {
  const columns = Math.ceil(Math.sqrt(count))
  return {
    columns,
    rows: Math.ceil(count / columns),
  }
}
