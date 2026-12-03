import type {MoodGrade} from '#src/moods/base/Mood.ts'
import type {Node} from 'three/webgpu'

import {luminance, mix, uniform, vec4} from 'three/tsl'
import {Color, SRGBColorSpace, Vector3} from 'three/webgpu'

/** a gradient map showing at `amount` (0–1) of its strength */
export type ShownGrade = {
  amount: number
  grade: MoodGrade
}

const color = new Color
const rgb = {
  r: 0,
  g: 0,
  b: 0,
}
const paint = (target: {value: Vector3}, hex: number) => {
  color.set(hex).getRGB(rgb, SRGBColorSpace)
  target.value.set(rgb.r, rgb.g, rgb.b)
}

/** One display-space gradient map, independent of the live stack so an artwork can draw exactly the same grade without changing the world. */
export class MoodGradeLayer {
  private readonly amount = uniform(0)
  private readonly highlight = uniform(new Vector3)
  private readonly midtone = uniform(new Vector3)
  private readonly shadow = uniform(new Vector3)

  constructor(grade?: MoodGrade) {
    this.set(grade)
  }

  draw(frame: Node<'vec3'>): Node<'vec3'> {
    const tone = luminance(frame).saturate()
    const lower = mix(this.shadow, this.midtone, tone.mul(2).saturate())
    const mapped = mix(lower, this.highlight, tone.mul(2).sub(1).saturate())
    return mix(frame, mapped, this.amount)
  }

  set(grade?: MoodGrade, amount = 1) {
    this.amount.value = grade ? grade.strength * amount : 0
    if (grade) {
      paint(this.shadow, grade.shadow)
      paint(this.midtone, grade.midtone)
      paint(this.highlight, grade.highlight)
    }
  }
}

/** how many gradient maps a frame takes on at once, one over the other */
const depth = 4
const layers = Array.from({length: depth}, () => new MoodGradeLayer)

/**
 * Shows `grades` in every frame that {@link gradeMood} passes, each over the ones before it, or nothing without any.
 * Beyond the four a frame takes on, the faintest are left out.
 */
export function paintMoodGrades(grades: ReadonlyArray<ShownGrade>) {
  const shown = grades.length > depth ? grades.filter(entry => grades.filter(other => other.amount * other.grade.strength > entry.amount * entry.grade.strength).length < depth).slice(0, depth) : grades
  for (const [index, layer] of layers.entries()) {
    const entry = shown.at(index)
    layer.set(entry?.grade, entry?.amount)
  }
}

/**
 * Lays the gradient maps of the moods showing over `frame`, a color in display space, after the output transform, one over the other: each one’s luminance picks a color from the shadow over the midtone to the highlight, which replaces part of the color it was laid over.
 * A gradient map is display-referred: before tone mapping, every lamp and highlight would sit far past its highlight color. It is an artistic grade on top of the tone mapping, which only brings the HDR frame into the screen’s range and stays as it is.
 */
export function gradeMood(frame: Node<'vec4'>): Node<'vec4'> {
  const graded = layers.reduce<Node<'vec3'>>((under, layer) => layer.draw(under), frame.rgb)
  return vec4(graded, frame.a)
}
