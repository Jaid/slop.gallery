import type {Node, NodeBuilder, NodeFrame} from 'three/webgpu'

import {Fn, positionPrevious, renderGroup, time, uniform} from 'three/tsl'

type Float = Node<'float'>
/** `@types/three` lacks how three tells that it draws the motion too. */
type MotionBuilder = NodeBuilder & {needsPreviousData: () => boolean}

/** the shader time every renderer’s frames last drew at and the one they drew at before */
const drawn = new WeakMap<NodeFrame, {
  before: number
  frameId: number
  now: number
}>
/** What the shaders’ `time` was in the frame drawn before this one. Not `time` less `deltaTime`, as frame deltas go on while `?frozen_time` or a film holds the time. */
const previousTime = uniform(0).setGroup(renderGroup).onRenderUpdate(frame => {
  const last = drawn.get(frame)
  if (last?.frameId !== frame.frameId) {
    drawn.set(frame, {
      before: last?.now ?? frame.time,
      frameId: frame.frameId,
      now: frame.time,
    })
  }
  return drawn.get(frame)!.before
})

/**
 * The position node of vertices the shader moves by itself, from where one lies at any time in seconds.
 *
 * Three takes the motion of a vertex, which the temporal antialiasing follows back to its history, from where it lies in the geometry. One moved by a plain `positionNode` counts as having come all the way from there in every frame, so whatever wears it is never antialiased. This also works out where the vertex was in the frame before.
 *
 * `at` runs a second time for that, with `now` false, when it must not change anything else, like the normal.
 */
export default function moving(at: (seconds: Float, now: boolean) => Node<'vec3'>) {
  return Fn((_inputs: Readonly<Record<string, unknown>>, builder: NodeBuilder) => {
    if ((builder as MotionBuilder).needsPreviousData()) {
      positionPrevious.assign(at(previousTime, false))
    }
    return at(time, true)
  })({})
}
