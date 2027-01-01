export type Point = readonly [x: number, z: number]

/** Squared paper a weaver’s chart is drawn on. Every square takes one dye, whole, as every knot does, so nothing is smoothed. Lengths are in squares. */
export default class SquaredPaper {
  private readonly squares: Uint32Array

  constructor(readonly columns: number, readonly rows: number, ground: number) {
    this.squares = new Uint32Array(columns * rows).fill(ground)
  }

  /** The dye of a square. */
  at(column: number, row: number) {
    return this.squares[row * this.columns + column]
  }

  disc([x, z]: Point, radius: number, dye: number) {
    this.polygon(Array.from({length: 24}, (_, corner): Point => {
      const angle = corner / 24 * Math.PI * 2
      return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]
    }), dye)
  }

  /** Fills an outline and runs a line of another dye round it, `weight` squares outside of it. */
  outlined(outline: ReadonlyArray<Point>, dye: number, line: number, weight: number) {
    this.stroke([...outline, outline[0]], weight * 2, line)
    this.polygon(outline, line)
    this.polygon(outline, dye)
  }

  /** Fills every square whose middle lies inside the outline. */
  polygon(outline: ReadonlyArray<Point>, dye: number) {
    const heights = outline.map(([, z]) => z)
    const first = Math.max(0, Math.ceil(Math.min(...heights) - 0.5))
    const last = Math.min(this.rows - 1, Math.floor(Math.max(...heights) - 0.5))
    for (let row = first; row <= last; row++) {
      const z = row + 0.5
      const crossings: Array<number> = []
      for (const [index, [ax, az]] of outline.entries()) {
        const [bx, bz] = outline[(index + 1) % outline.length]
        if (az <= z !== bz <= z) {
          crossings.push(ax + (z - az) / (bz - az) * (bx - ax))
        }
      }
      crossings.sort((a, b) => a - b)
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        const from = Math.max(0, Math.ceil(crossings[pair] - 0.5))
        const to = Math.min(this.columns, Math.ceil(crossings[pair + 1] - 0.5))
        if (to > from) {
          this.squares.fill(dye, row * this.columns + from, row * this.columns + to)
        }
      }
    }
  }

  rectangle([x, z]: Point, [toX, toZ]: Point, dye: number) {
    this.polygon([[x, z], [toX, z], [toX, toZ], [x, toZ]], dye)
  }

  /** Fills a shape in whole steps of `step` squares, with a line `weight` squares wide round all of it. */
  steps(step: number, covers: (x: number, z: number) => boolean, dye: number, line: number, weight: number) {
    const blocks: Array<Point> = []
    for (let z = 0; z < this.rows; z += step) {
      for (let x = 0; x < this.columns; x += step) {
        if (covers(x + step / 2, z + step / 2)) {
          blocks.push([x, z])
        }
      }
    }
    for (const [grow, fill] of [[weight, line], [0, dye]]) {
      for (const [x, z] of blocks) {
        this.rectangle([x - grow, z - grow], [x + step + grow, z + step + grow], fill)
      }
    }
  }

  /** A line of the given width along the points, round at its ends and corners. */
  stroke(points: ReadonlyArray<Point>, width: number, dye: number) {
    for (const [index, [x, z]] of points.entries()) {
      this.disc([x, z], width / 2, dye)
      if (!index) {
        continue
      }
      const [fromX, fromZ] = points[index - 1]
      const length = Math.hypot(x - fromX, z - fromZ)
      if (!length) {
        continue
      }
      const acrossX = (fromZ - z) / length * width / 2
      const acrossZ = (x - fromX) / length * width / 2
      this.polygon([[fromX + acrossX, fromZ + acrossZ], [x + acrossX, z + acrossZ], [x - acrossX, z - acrossZ], [fromX - acrossX, fromZ - acrossZ]], dye)
    }
  }
}

/** Moves an outline drawn round its own middle to a place, scaled and turned by `angle` radians from +x toward +z. */
export const place = (outline: ReadonlyArray<Point>, [x, z]: Point, scale = 1, angle = 0): Array<Point> => {
  const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale]
  return outline.map(([px, pz]) => [x + px * cos - pz * sin, z + px * sin + pz * cos])
}
/** An outline continued across its own x axis, given its half at +z from one end to the other. */
export const symmetrical = (half: ReadonlyArray<Point>): Array<Point> => [...half, ...half.toReversed().filter(([, z]) => z !== 0).map(([x, z]): Point => [x, -z])]
