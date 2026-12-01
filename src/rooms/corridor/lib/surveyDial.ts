import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, Vector2} from 'three/webgpu'

import {meridianDial} from './meridian.ts'

const {radius, x, y, bay: {z}} = meridianDial
const turn = Math.PI * 2
/** A surveyed bearing cast in enamel and bronze, with clocklike minute marks and a faceted needle. */
export default function surveyDial() {
  // Parts are modeled face-up along +z, then mounted on the east wall looking across the hall.
  const body = new CylinderGeometry(radius, radius + 0.015, 0.043, 80)
  body.rotateX(Math.PI / 2).translate(0, 0, 0.021)
  const brass: Array<BufferGeometry> = [ring(radius - 0.018, 0.031, 0.037), ring(0.948, 0.008, 0.047), ring(0.755, 0.006, 0.047), ring(0.52, 0.008, 0.047), ring(0.12, 0.018, 0.071)]
  const iron: Array<BufferGeometry> = [ring(0.714, 0.018, 0.048)]
  for (let i = 0; i < 72; i++) {
    const length = (i % 6 === 0 ? 0.089 : 0.039) + (i % 18 === 0 ? 0.056 : 0)
    const width = i % 6 === 0 ? 0.013 : 0.006
    const tick = new BoxGeometry(width, length, 0.007)
    brass.push(tick.translate(0, 0.923 - length / 2, 0.046).rotateZ(i * turn / 72))
  }
  for (let i = 0; i < 8; i++) {
    const tip = i % 2 === 0 ? 0.817 : 0.578
    const foot = i % 2 === 0 ? 0.114 : 0.102
    for (const [side, finish] of [[-1, iron], [1, brass]] as const) {
      const shape = new Shape([new Vector2(0, 0), new Vector2(side * foot, foot * 1.21), new Vector2(0, tip)])
      const point = new ExtrudeGeometry(shape, {
        depth: i % 2 === 0 ? 0.027 : 0.016,
        bevelEnabled: false,
      })
      finish.push(point.translate(0, 0, 0.044).rotateZ(i * turn / 8))
    }
  }
  const cap = new SphereGeometry(0.105, 24, 12)
  brass.push(cap.scale(1, 1, 0.44).translate(0, 0, 0.087))
  for (const part of [body, ...brass, ...iron]) {
    part.rotateY(-Math.PI / 2).translate(x, y, z)
  }
  return {
    body,
    brass,
    iron,
  }
}

function ring(r: number, gauge: number, depth: number) {
  const geometry = new TorusGeometry(r, gauge, 6, 80)
  return geometry.translate(0, 0, depth)
}
