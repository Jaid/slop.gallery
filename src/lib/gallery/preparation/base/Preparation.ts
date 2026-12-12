import type {ReactNode} from 'react'
import type {Object3D} from 'three/webgpu'

import {Group, Mesh} from 'three/webgpu'

import {startLoading} from '#src/lib/loadingItems.ts'
import {telemetry} from '#src/lib/telemetry/index.ts'

/** what the loading items of preparations start with, which no preparation waits for */
export const preparationItem = 'preparation:'
/** frames in a row in which what a preparation draws stays the same while nothing but preparations is loading, after which it is done; React swaps in the material of a decoded image or shows rasterized lettering a frame or two after what it waited for came in, which leaves room for that */
export const quietFrames = 10
/** milliseconds a preparation waits at most for the page to stop loading, after which it is done whatever is left, so one that never settles doesn’t keep drawing */
export const patience = 120_000

/** Draws every mesh of `object` regardless of the frustum, since none of them covers a pixel the frustum could hold. */
const uncull = (object: Object3D) => object.traverse(child => {
  child.frustumCulled = false
})

/**
 * Something the scene shows later, prepared ahead, like a fusion’s portal: drawn in every pass of the frame scene at a scale of 0, so it covers no pixel, which builds its node graphs and compiles its pipelines in the background, until it is done.
 * Its parts start drawing one at a time, a part a frame among all preparations, see {@link reveal}, as building the node graphs of a part takes a long frame of its own. Those it makes through React are its root’s children; those it makes itself, like spares, it puts into its root when their turn comes.
 * It is done once all of them draw and nothing changed for {@link quietFrames} frames while nothing but preparations was loading, the pipelines it asked for included. It then hides and stays, as three keeps a pipeline only while something uses it: whatever needs one of them later finds it compiled.
 * Things it makes for one later user, like the visuals of the next portal, it keeps as spares, which that user takes over with everything they built for every pass already, also before their turn to draw came. It makes one only where none of the same waits for its user yet, a spare of an earlier preparation’s, say.
 * Preparing the same again, once a user took a spare over, only makes spares anew: what a first one draws to keep its pipelines compiled, it keeps compiled for every later one.
 */
export default abstract class Preparation {
  /** whether an earlier preparation of the same keeps its pipelines compiled, so it only makes spares where none waits for its user */
  readonly again: boolean
  /** whether it is done, after which it no longer draws */
  done = false
  /** frames drawn since it mounted */
  frames = 0
  readonly id: string
  /** what it prepares, which every preparation of the same shares, like `frame-louis` */
  readonly key: string
  /** the objects it makes itself rather than through React, spares among them, which it holds until someone takes them over */
  protected readonly objects = new Set<Object3D>
  /** when it was queued, by `performance.now()` */
  readonly queuedAt = performance.now()
  /** what it draws, at a scale of 0, where the camera was as it mounted */
  readonly root = new Group
  /** what it drew in the last frame, see {@link survey} */
  #drawn = ''
  #loaded?: () => void
  #mounted = false
  /** frames in a row that nothing changed in */
  #quiet = 0
  /** the children of its root it hid until their turn */
  readonly #seen = new Set<Object3D>
  /** for each kind of spare it makes, whether one still waits for its user, its own or another preparation’s */
  readonly #spares: Array<() => boolean> = []

  /** the parts waiting for their turn to draw, in order */
  #waiting: Array<{
    /** whether to attach the object to the root, rather than reveal it in place */
    attach?: boolean
    /** The group of a mesh waiting inside it, like a portal’s disc. */
    group?: Object3D
    object: Object3D
  }> = []

  constructor(key: string, id: string, again = false) {
    this.key = key
    this.id = id
    this.again = again
    this.root.name = `preparation-${id}`
    this.root.scale.setScalar(0)
  }

  /** A repeat draws nothing permanent. Once all its spares have gone, even its empty root can go. */
  get empty() {
    return this.again && this.done && !this.objects.size
  }

  /** the item `get_loading_items` lists until it is done */
  get loadingItem() {
    return `${preparationItem}${this.id}`
  }

  /** whether a later user took over a spare of a kind it makes and none of the kind waits anymore, after which preparing the same again makes new ones */
  get spent() {
    return this.#spares.some(waiting => !waiting())
  }

  /** Takes in a frame before it draws, while `othersLoading` tells whether anything but preparations is loading, and finishes once all of its parts draw and nothing changed for {@link quietFrames} frames in a row, or it waited past its {@link patience}; returns whether it finished now. */
  advance(othersLoading: boolean, now = performance.now()) {
    if (this.done || !this.#mounted) {
      return false
    }
    this.frames++
    // Whatever React mounted since waits for its turn too.
    for (const child of this.root.children) {
      if (this.#seen.has(child) || this.objects.has(child)) {
        continue
      }
      this.#seen.add(child)
      child.visible = false
      this.#waiting.push({object: child})
    }
    const drawn = this.survey()
    if (othersLoading || this.#waiting.length || drawn !== this.#drawn) {
      this.#drawn = drawn
      this.#quiet = 0
    } else {
      this.#quiet++
    }
    const late = now - this.queuedAt > patience
    if (this.#quiet < quietFrames && !late) {
      return false
    }
    this.finish(now, late)
    return true
  }

  /** Draws a spare only until it’s taken, even if taken before its first draw. Its new owner disposes it. If `waiting` is given, watch that pool for repeat requests and only make a spare when it’s empty. */
  protected drawSpare(make: (taken: () => void) => Object3D, waiting?: () => boolean) {
    if (waiting) {
      this.#spares.push(waiting)
      if (waiting()) {
        return
      }
    }
    const object = make(() => {
      this.objects.delete(object)
      this.release(object)
      this.root.remove(object)
    })
    this.objects.add(object)
  }

  /** Ends its load and hides what it drew, which it keeps, so the pipelines stay compiled for whatever needs them later. */
  finish(now = performance.now(), late = false) {
    if (this.done) {
      return
    }
    this.done = true
    this.root.visible = false
    this.release()
    this.#seen.clear()
    this.#loaded?.()
    if (late) {
      console.warn(`The preparation ${this.id} gave up waiting for the page to stop loading after ${patience / 1000} s.`)
    }
    telemetry?.event('preparation.done', {
      'preparation.id': this.id,
      'preparation.frames': this.frames,
      'preparation.late': late,
      'preparation.ms': Math.round(now - this.queuedAt),
    })
  }

  /** Queues the objects it makes itself for their turn, all but those taken over already, and starts taking in frames. */
  mount() {
    if (this.#mounted) {
      return
    }
    this.#mounted = true
    for (const object of this.objects) {
      if (!object.parent) {
        this.#waiting.push({
          object,
          attach: true,
        })
      }
    }
  }

  /** Lists it as loading until it is done. */
  queue() {
    this.#loaded ??= startLoading(this.loadingItem)
  }

  /** what it draws through React, inside its root, whatever that builds like the world’s own */
  abstract render(): ReactNode

  /** Lets the next part waiting for its turn draw from this frame on, skipping spares taken over meanwhile; returns whether one did. */
  reveal() {
    while (!this.done) {
      const next = this.#waiting.shift()
      if (!next) {
        return false
      }
      const {object, attach} = next
      if (!attach) {
        object.visible = true
      } else if (object.parent) {
        continue
      } else {
        this.root.add(object)
        if (object instanceof Group) {
          this.stagger(object as Group)
        }
      }
      uncull(object)
      return true
    }
    return false
  }

  /** A handoff or timeout must never leave part of the portal hidden. Without an object, release everything. */
  private release(object?: Object3D) {
    this.#waiting = this.#waiting.filter(part => {
      if (object && part.object !== object && part.group !== object) {
        return true
      }
      if (!part.attach) {
        part.object.visible = true
      }
      return false
    })
  }

  /** A portal is a dozen shaders. Start its first mesh now, then one per frame before the other parts. */
  private stagger(group: Group) {
    const meshes: Array<Object3D> = []
    group.traverseVisible(child => {
      if (child instanceof Mesh) {
        meshes.push(child)
      }
    })
    for (let index = meshes.length - 1; index > 0; index--) {
      const object = meshes[index]
      object.visible = false
      this.#waiting.unshift({
        group,
        object,
      })
    }
  }

  /** Draws every mesh it shows regardless of the frustum and tells what shows now: each mesh with its materials, which changes as React swaps in the material for a decoded image or shows lettering once it is rasterized. */
  private survey() {
    const parts: Array<string> = []
    this.root.traverseVisible(object => {
      if (!(object instanceof Mesh)) {
        return
      }
      object.frustumCulled = false
      const {material: drawnWith} = object as Mesh
      const materials = Array.isArray(drawnWith) ? drawnWith : [drawnWith]
      parts.push(`${object.id}:${materials.map(material => material.id).join('+')}`)
    })
    return parts.join(',')
  }
}
