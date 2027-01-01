import type {Projection} from './GalleryDrawingPipeline.ts'
import type {GraphicsQuality} from './graphicsPreference.ts'
import type {StreamBudget} from './streamBudget.ts'
import type {Drawable} from './worldBounds.ts'
import type {WebgpuRendererOptions} from 'three-fiber-game'
import type {Camera, Material, Scene} from 'three/webgpu'
import type {Arrayable} from 'type-fest'

import registerGt7ToneMapping from 'gt7-tone-mapping'
import {WebgpuRenderer} from 'three-fiber-game'
import {Object3D, Vector3} from 'three/webgpu'

import {startLoading, trackLoadingItems} from '#src/lib/loadingItems.ts'
import {BatchedLighting} from '#src/lib/materials/lights/base/BatchedLightsNode.ts'
import perceptualDistance from '#src/lib/perceptualDistance.ts'
import {telemetry} from '#src/lib/telemetry/index.ts'

import diffuseFillLights from '../materials/lights/fillLights.ts'
import GalleryDrawingPipeline from './GalleryDrawingPipeline.ts'
import {cinematicMaxTextureSize, graphicsQuality} from './graphicsMode.ts'
import {readStreamBudget} from './streamBudget.ts'
import {hasGeometry, worldBounds} from './worldBounds.ts'

type Culler = (camera: Camera) => void
/** what three keeps render objects by besides their object and material: passes into targets of the same layout with the same outputs share one, like the view and its reflection, so whatever one of them built, the other draws for free */
type RenderContext = object
type RenderObject = {
  camera: Camera
  context: RenderContext
  material: {
    name: string
    type: string
  }
  object: Object3D
  scene: Object3D
}
type PromiseSink = {push: (promise: Promise<void>) => void}
/** WebGPUBackend parameters three doesn’t type, which it reads when it requests the device in `init` */
type BackendInternals = {
  device?: GPUDevice
  parameters: {
    device?: GPUDevice
    powerPreference?: GPUPowerPreference
    requiredLimits: Record<string, number>
  }
}
/** color attachment bytes per sample the full set of scene outputs fits within, including screen-space reflections; WebGPU guarantees 32 and desktop GPUs offer 64 or more */
const wideColorAttachmentBytes = 64
/** sampled textures per shader stage that cinematic asks for; its heaviest fragment shaders sample 18, above the 16 WebGPU guarantees */
const cinematicSampledTextures = 32
/** Renderer internals that three doesn’t type. */
type Internals = {
  _currentRenderBundle: unknown
  /** the context of the pass that is projecting or drawing */
  _currentRenderContext: RenderContext | null
  _nodes: {
    getForRender: (renderObject: RenderObject) => unknown
    nodeFrame: {frameId: number}
  }
  _pipelines: {
    getForRender: (renderObject: RenderObject, promises: PromiseSink | null) => unknown
    /** whether the render object still has a pipeline of its own, which it loses as it is disposed */
    has: (renderObject: RenderObject) => boolean
    isReady: (renderObject: RenderObject) => boolean
    updateForRender: (renderObject: RenderObject) => void
  }
}

// eslint-disable-next-line typescript/unbound-method -- Only compared, to find classes that override it.
const updateMatrixWorld = Object3D.prototype.updateMatrixWorld
/** an object’s name, or else its type inside the nearest named ancestor, to tell telemetry and loading items apart */
const objectLabel = (object: Object3D) => {
  if (object.name) {
    return object.name
  }
  let ancestor = object.parent
  while (ancestor && !ancestor.name) {
    ancestor = ancestor.parent
  }
  return ancestor ? `${ancestor.name}>${object.type}` : object.type
}
/** each object’s position, quaternion and scale when its matrix was last composed */
const poses = new WeakMap<Object3D, Float64Array>
const parents = new WeakMap<Object3D, Object3D | null>
/**
 * Like `updateMatrixWorld`, but only composes matrices whose transform or parent changed since the last call.
 * three recomposes every matrix of the scene each frame, although almost nothing in the gallery moves.
 */
export const updateChangedMatrices = (object: Object3D, parentChanged: boolean) => {
  // Cameras and other classes with their own bookkeeping keep three’s update.
  if (object.updateMatrixWorld !== updateMatrixWorld) {
    object.updateMatrixWorld(parentChanged)
    return
  }
  let changed = parentChanged
  if (parents.get(object) !== object.parent) {
    parents.set(object, object.parent)
    changed = true
  }
  if (object.matrixAutoUpdate) {
    const {position: p, quaternion: q, scale: s} = object
    let pose = poses.get(object)
    if (!pose) {
      pose = new Float64Array(10)
      poses.set(object, pose)
      pose[0] = Number.NaN
    }
    if (pose[0] !== p.x || pose[1] !== p.y || pose[2] !== p.z || pose[3] !== q.x || pose[4] !== q.y || pose[5] !== q.z || pose[6] !== q.w || pose[7] !== s.x || pose[8] !== s.y || pose[9] !== s.z) {
      pose.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z])
      object.updateMatrix()
    }
  }
  if (object.matrixWorldNeedsUpdate || changed) {
    if (object.matrixWorldAutoUpdate) {
      if (object.parent) {
        object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix)
      } else {
        object.matrixWorld.copy(object.matrix)
      }
    }
    object.matrixWorldNeedsUpdate = false
    changed = true
  }
  for (const child of object.children) {
    if (child.matrixWorldAutoUpdate || changed) {
      updateChangedMatrices(child, changed)
    }
  }
}
// Milliseconds a warming frame may spend building the node graphs of objects drawn outside the camera frustum. Behind the loading screen, long frames matter less than getting through the scene: a frame’s own rendering adds up over many short ones.
const warmupBuildBudget = 50
/** the least a build is expected to cost, in milliseconds, so a frame never admits more than a budget’s worth of objects whose materials are built already */
const minimumBuildCost = 0.1
/** the build cost passes of a render context are expected to have for a material they haven’t built yet, in milliseconds, until they built one */
const initialFreshBuildCost = 30
/** milliseconds after which a pipeline that compiled in the background is logged as slow */
const slowPipelineMs = 500
/** frames in a row without anything left to stream after which streaming stops */
const streamedIdleFrames = 300

/**
 * Instruments real lifecycle operations and keeps per-frame work in the frame scene to once per frame:
 * matrices update before the first pass and pipelines compile in the background instead of blocking the GPU process.
 */
export class GalleryRenderer extends WebgpuRenderer {
  /** objects that every pass of the current frame skips, including their children */
  readonly hidden = new Set<Object3D>
  /** objects that only the camera and its reflection leave out, while shadow maps keep them as casters */
  readonly hiddenFromView = new Set<Object3D>
  /** the cameras of shadow maps, which draw {@link hiddenFromView} */
  readonly shadowCameras = new WeakSet<Camera>
  /** the cameras of shadow maps of lights from outside the rooms, like the sun, which draw {@link hidden} too */
  readonly unculledCameras = new WeakSet<Camera>
  /** what warming went through so far, for loading telemetry */
  readonly warmup = {
    /** milliseconds spent building node graphs of admitted objects */
    buildMs: 0,
    frames: 0,
    /** objects admitted outside the camera frustum */
    objects: 0,
  }
  /** milliseconds this frame spent building node graphs */
  private buildTime = 0
  /** the materials the passes of each render context built node graphs for already; kept by camera instead, all that the reflection built would count as new to the view, which then admits one object per frame without building any */
  private readonly builtMaterials = new WeakMap<RenderContext, WeakSet<object>>
  /** the sequence numbers of the pipelines still compiling in the background, oldest first */
  private readonly compilingPipelines = new Set<number>
  private culledCamera: Camera | null = null
  private culler: Culler | null = null
  /** how every render projects its scene; the frame scene’s passes swap in {@link frameProjection} */
  private readonly drawing = new GalleryDrawingPipeline
  /** The main view’s position, also used by its nested shadow and reflection passes. */
  private readonly eye = new Vector3
  private frame = -1
  /** how the passes of the frame scene project objects, see {@link installProjection} */
  private frameProjection: Projection = this.drawing.standard
  private frameScene: Scene | null = null
  /** per render context, the recent average of milliseconds spent building an object whose material its passes haven’t built yet, which is far less for shadow maps than for the view */
  private readonly freshBuildCosts = new WeakMap<RenderContext, number>
  /** shadow cameras that left out objects not built yet this frame, with those objects */
  private gatedCameras = new Map<Camera, Set<Object3D>>
  /** objects that streaming left out of passes other than shadow maps this frame although they will get their turn */
  private gatedObjects = new Set<Object3D>
  /** shadow cameras whose map left out objects not built yet the last time it rendered, so it must render again, with those objects */
  private readonly incompleteCameras = new Map<Camera, Set<Object3D>>
  private initialization?: Promise<this>
  /** what building each material took the last time a pass other than a shadow map built it from scratch, in milliseconds; a heavy material is heavy in every such pass */
  private readonly materialBuildCosts = new WeakMap<object, number>
  /** whether a render object’s pipeline has compiled, as three tells it, which {@link compilePipelinesAsync} wraps for the passes; nothing has before that */
  private pipelineReady: (renderObject: RenderObject) => boolean = () => false
  /** the sequence number of the last pipeline that started compiling in the background */
  private pipelineSequence = 0
  /** the build cost this frame’s admissions are expected to add up to */
  private plannedBuildCost = 0
  /** projects objects outside of loading, leaving out {@link hidden} outside of {@link unculledCameras} and, outside of shadow maps, {@link hiddenFromView} */
  private projectCulled?: Projection
  private projectStreaming?: Projection
  /** projects objects while loading, admitting the next ones outside the frustum */
  private projectWarming?: Projection
  /** shadow cameras whose map rendered this frame while streaming */
  private readonly renderedShadowCameras = new Set<Camera>
  /** shadow cameras whose map left out objects whose pipelines were still compiling, with the sequence number of the last pipeline that had started by then */
  private readonly shadowsAwaitingPipelines = new Map<Camera, number>
  /** the recent average of milliseconds spent building an object whose material the passes of its render context built already, which three mostly takes from its caches */
  private sharedBuildCost = 1
  /** milliseconds a streaming frame may spend building the node graphs of objects drawn for the first time in a pass, or `false` for no limit, see {@link setStreamBudget}. Building happens synchronously, from a few milliseconds per object to over a hundred for the heaviest; a frame always admits at least one. */
  private streamBudget: StreamBudget = readStreamBudget()
  private streamFound = false
  private streamIdle = 0
  private streaming = false
  private streamPriority: ((object: Object3D) => boolean) | null = null
  private streamPriorityFound = false
  private streamRest = false
  private readonly untrackLoading: () => void
  /** objects that streaming left out of passes other than shadow maps last frame although they will get their turn */
  private waitingObjects = new Set<Object3D>
  private warmedFrame = -1
  private warming = false
  /** the cameras each object was drawn for outside their frustum while loading */
  private readonly warmObjects = new WeakMap<Object3D, Set<Camera>>
  private warmupAdmissions = 0
  /** what each watched object went through the frame scene’s passes as since, one render object for each of its materials in each pass, see {@link watch} */
  private readonly watched = new Map<Object3D, Set<RenderObject>>

  constructor(options: WebgpuRendererOptions, private readonly quality: GraphicsQuality = graphicsQuality) {
    super({
      ...options,
      requiredLimits: {
        ...quality === 'cinematic' ? {maxTextureDimension2D: cinematicMaxTextureSize} : {},
      },
      alpha: false,
      antialias: false,
    })
    registerGt7ToneMapping(this)
    this.lighting = new BatchedLighting
    this.drawingPipeline = this.drawing
    this.createProjections()
    this.untrackLoading = trackLoadingItems(() => {
      // Incomplete shadow maps render again one per frame in turn, so what they left out stays listed until their next turn. Listing only what last frame’s passes left out would jump with whichever map rendered.
      const waiting = new Set(this.waitingObjects)
      for (const objects of this.incompleteCameras.values()) {
        for (const object of objects) {
          waiting.add(object)
        }
      }
      return [
        ...this.warming && this.warmedFrame !== this.frame ? ['warmup'] : [],
        ...waiting.values().map(object => `stream:${object.name || object.uuid}`),
        ...this.incompleteCameras.keys().map(camera => `shadow-map:${camera.uuid}`),
      ]
    })
  }

  /** whether the device holds the full set of scene outputs including screen-space reflections; false before `init` and on adapters offering less than {@link wideColorAttachmentBytes} */
  get hasWideColorAttachments() {
    const {device} = this.backend as unknown as BackendInternals
    return (device?.limits.maxColorAttachmentBytesPerSample ?? 0) >= wideColorAttachmentBytes
  }

  private get internals() {
    return this as unknown as Internals
  }

  /** whether warming draws every object in every pass, see {@link setWarming} */
  get isWarming() {
    return this.warming
  }

  /** the number of render pipelines that are still compiling in the background */
  get pendingPipelines() {
    return this.compilingPipelines.size
  }

  /** {@link streamBudget} as what {@link withinBudget} compares with */
  private get streamedBuildBudget() {
    return this.streamBudget === false ? Number.POSITIVE_INFINITY : this.streamBudget
  }

  /** whether the last warming frame drew every object in the frame scene, so all that is left are pipelines compiling in the background */
  get warmedAll() {
    return this.warmedFrame === this.frame
  }

  override compileAsync(scene: Object3D, camera: Camera, targetScene?: Scene | null) {
    return telemetry ? telemetry.wrap('three.compile', () => super.compileAsync(scene, camera, targetScene)) : super.compileAsync(scene, camera, targetScene)
  }

  /**
   * Whether an object under {@link watch} draws by now: a pass of the frame scene went through it since, which builds the node graphs of its materials and uploads its geometry and its textures, and every pass that did has its pipelines compiled, so it draws there, and so does at once whatever shares them, like the work a portal rehearses.
   * A pass that never went through it, like the shadow map of a lamp out of its reach, has compiled nothing for it.
   */
  compiled(object: Object3D) {
    const drawn = this.watched.get(object)
    if (!drawn) {
      return false
    }
    const {_pipelines: pipelines} = this.internals
    for (const renderObject of drawn) {
      if (!pipelines.has(renderObject)) {
        // Disposed since, like one whose material changed; what took its place counts once a pass went through that.
        drawn.delete(renderObject)
      } else if (!this.pipelineReady(renderObject)) {
        return false
      }
    }
    return drawn.size > 0
  }

  override async dispose() {
    this.untrackLoading()
    await super.dispose()
  }

  override init(): Promise<this> {
    this.initialization ??= this.requestLimits().then(() => (telemetry ? telemetry.wrap('three.init', () => super.init()) : super.init())).then(renderer => {
      this.compilePipelinesAsync()
      return renderer
    })
    return this.initialization
  }

  /**
   * Runs passes of the frame scene that belong to the camera’s frame, such as its reflection rendered ahead of it, with the frame’s matrices and the camera’s culling.
   * Shadow faces and reflections render the same scene again within a frame. They reuse the matrices of the first pass instead of walking the whole scene graph every time.
   */
  prepass(scene: Object3D, camera: Camera, pass: () => void) {
    if (scene !== this.frameScene || !scene.matrixWorldAutoUpdate) {
      pass()
      return
    }
    this.startFrame(camera)
    if (this.culler && this.culledCamera !== camera) {
      this.culledCamera = camera
      this.culler(camera)
    }
    scene.matrixWorldAutoUpdate = false
    try {
      pass()
    } finally {
      scene.matrixWorldAutoUpdate = true
    }
  }

  override render(scene: Object3D, camera: Camera) {
    const {drawing} = this
    const outer = drawing.projection
    // Only the frame scene warms and streams. A postprocessing pass draws a quad of its own, which streaming would leave out until a later frame, and the quad of the final pass is what draws the scene pass, so that frame would never come.
    drawing.projection = scene === this.frameScene ? this.frameProjection : drawing.standard
    try {
      if (scene !== this.frameScene || !scene.matrixWorldAutoUpdate) {
        // Shadow maps render within the frame’s passes.
        if (this.shadowCameras.has(camera)) {
          if (this.streaming) {
            this.renderedShadowCameras.add(camera)
          }
          // Once the pipelines it waited for are ready, the map draws what it left out.
          if (!this.awaitsPipelines(camera)) {
            this.shadowsAwaitingPipelines.delete(camera)
          }
        }
        super.render(scene, camera)
        return
      }
      this.prepass(scene, camera, () => {
        super.render(scene, camera)
      })
    } finally {
      drawing.projection = outer
    }
  }

  /** Sets the function that fills {@link hidden} for the camera of each frame, once the frame’s matrices are up to date. */
  setCuller(culler: Culler | null) {
    this.culler = culler
    this.culledCamera = null
    this.hidden.clear()
    this.hiddenFromView.clear()
  }

  /** Sets the scene the game renders every frame, together with its shadow and reflection passes. */
  setFrameScene(scene: Scene | null) {
    this.frameScene = scene
  }

  /** Sets how many milliseconds a streaming frame may spend building, or `false` for no limit, from the next frame on; `?stream_budget` by default. */
  setStreamBudget(budget: StreamBudget) {
    this.streamBudget = budget
  }

  /**
   * Builds the objects not drawn in a pass yet a few per frame after loading, instead of all at once when they first come into view. Until then, a pass leaves them out.
   * Objects the priority accepts come first, the rest once no prioritized one is left, and streaming stops after a while without anything left to build.
   */
  setStreaming(streaming: boolean) {
    this.streaming = streaming
    this.streamIdle = 0
    this.incompleteCameras.clear()
    this.gatedCameras.clear()
    this.renderedShadowCameras.clear()
    this.waitingObjects.clear()
    this.gatedObjects.clear()
    this.installProjection()
  }

  /** Sets which objects streaming builds first, all by default. */
  setStreamPriority(priority: ((object: Object3D) => boolean) | null) {
    this.streamPriority = priority
  }

  /** Draws every object of the frame scene in every pass, regardless of the camera frustum, so that all their pipelines compile while loading. */
  setWarming(warming: boolean) {
    this.warming = warming
    this.installProjection()
  }

  /** Whether the shadow map of this camera left out objects that streaming hasn’t built yet, or whose pipelines were still compiling and are ready by now, so it must render again. */
  shadowIncomplete(camera: Camera) {
    return this.incompleteCameras.has(camera) || this.shadowsAwaitingPipelines.has(camera) && !this.awaitsPipelines(camera)
  }

  /**
   * Watches an object of the frame scene from now on, whatever an earlier watch saw of it forgotten, so {@link compiled} tells once it draws as it is by then, like after its material took another texture; the returned function stops watching.
   * Whoever shows something later draws it ahead where nothing sees it, like a fusion’s portal the work its result flips out as, and waits for this instead of guessing how long its pipelines take.
   */
  watch(object: Object3D) {
    const drawn = new Set<RenderObject>
    this.watched.set(object, drawn)
    return () => {
      if (this.watched.get(object) === drawn) {
        this.watched.delete(object)
      }
    }
  }

  /**
   * Admits an object to be built this frame, unless its expected cost would exceed the frame’s budget; a frame always admits at least one.
   * Objects are admitted while projecting, before any of them is built, so the cost is a guess: an object whose material no pass of the render context has built yet costs what that material took in another pass, or else about as much as the last such ones did in this context, while one that shares a built material is cheap. A single average would let a run of cheap objects lower it until a frame admits dozens of expensive ones at once.
   */
  private admit(object: Object3D, camera: Camera, budget: number) {
    const context = this.internals._currentRenderContext
    const built = context && this.builtMaterials.get(context)
    const materials = (object as Object3D & {material?: Arrayable<Material>}).material
    const fresh = (context && this.freshBuildCosts.get(context)) ?? initialFreshBuildCost
    // Shadow maps draw with materials of their own, so what the object’s material cost elsewhere tells nothing about them.
    const known = this.shadowCameras.has(camera) ? null : this.materialBuildCosts
    // They draw with the light’s shadow material in place of the object’s, so only their first object builds it from scratch.
    const override = this.frameScene?.overrideMaterial
    let cost = 0
    const list: ReadonlyArray<Material | undefined> = Array.isArray(materials) ? materials : [materials]
    for (const own of list) {
      const material = override && own?.allowOverride !== false ? override : own
      if (material && built?.has(material)) {
        cost += this.sharedBuildCost
      } else {
        cost += (material && known?.get(material)) ?? fresh
      }
    }
    if (!this.withinBudget(budget, cost)) {
      return false
    }
    this.warmupAdmissions++
    this.plannedBuildCost += cost
    return true
  }

  /** Carries what the last streaming frame found over to the next one. */
  private advanceStreaming() {
    // Everything else waits while prioritized objects are left.
    this.streamRest = !this.streamPriorityFound
    this.streamIdle = this.streamFound ? 0 : this.streamIdle + 1
    // A shadow map that didn’t render last frame still misses what it left out before.
    for (const camera of this.renderedShadowCameras) {
      const gated = this.gatedCameras.get(camera)
      if (gated) {
        this.incompleteCameras.set(camera, gated)
      } else {
        this.incompleteCameras.delete(camera)
      }
    }
    this.renderedShadowCameras.clear()
    this.gatedCameras = new Map
    const waiting = this.gatedObjects
    this.gatedObjects = this.waitingObjects
    this.gatedObjects.clear()
    this.waitingObjects = waiting
    this.streamFound = false
    this.streamPriorityFound = false
    if (this.streamIdle > streamedIdleFrames) {
      this.setStreaming(false)
    }
  }

  /** Whether a pipeline that had started compiling when the camera’s shadow map last left out an object is still compiling. */
  private awaitsPipelines(camera: Camera) {
    const until = this.shadowsAwaitingPipelines.get(camera)
    // Sequence numbers only grow and the set keeps their order, so its first one is the oldest still compiling.
    const oldest = this.compilingPipelines.values().next().value
    return until !== undefined && oldest !== undefined && oldest <= until
  }

  /** Replaces three’s synchronous pipeline creation for the frame scene. Objects are drawn once their pipeline is ready, so a new variant no longer stalls the frame. */
  private compilePipelinesAsync() {
    const internals = this.internals
    const pipelines = internals._pipelines
    const nodes = internals._nodes
    const buildNodes = nodes.getForRender.bind(nodes)
    // Only objects new to a pass build their node graphs, so timing them costs nothing in a settled frame.
    nodes.getForRender = renderObject => {
      const start = performance.now()
      try {
        return buildNodes(renderObject)
      } finally {
        const ms = performance.now() - start
        this.buildTime += ms
        const {context} = renderObject
        const built = this.builtMaterials.getOrInsertComputed(context, () => new WeakSet)
        if (built.has(renderObject.material)) {
          this.sharedBuildCost = Math.max(minimumBuildCost, this.sharedBuildCost * 0.7 + ms * 0.3)
        } else {
          built.add(renderObject.material)
          if (!this.shadowCameras.has(renderObject.camera)) {
            this.materialBuildCosts.set(renderObject.material, ms)
          }
          this.freshBuildCosts.set(context, Math.max(minimumBuildCost, (this.freshBuildCosts.get(context) ?? initialFreshBuildCost) * 0.7 + ms * 0.3))
        }
      }
    }
    let compiling: RenderObject | null = null
    const sink: PromiseSink = {
      push: promise => {
        const sequence = ++this.pipelineSequence
        this.compilingPipelines.add(sequence)
        const id = compiling ? `pipeline:${objectLabel(compiling.object)}/${compiling.material.name || compiling.material.type}` : 'pipeline'
        const loaded = startLoading(id)
        const start = performance.now()
        const settle = () => {
          this.compilingPipelines.delete(sequence)
          loaded()
          const ms = performance.now() - start
          if (ms >= slowPipelineMs) {
            telemetry?.event('pipeline.slow', {
              'pipeline.id': id,
              'pipeline.ms': Math.round(ms),
              'pipeline.pending': this.compilingPipelines.size,
            })
          }
        }
        void promise.then(settle, settle)
      },
    }
    const isReady = pipelines.isReady.bind(pipelines)
    this.pipelineReady = isReady
    // A shadow map only renders again once something in its light’s reach changes, so what it leaves out while their pipelines compile would stay missing. Without the walls and roofs in the sun’s map, the sun shafts fill the rooms.
    pipelines.isReady = renderObject => {
      const ready = isReady(renderObject)
      if (!ready && renderObject.scene === this.frameScene && this.shadowCameras.has(renderObject.camera)) {
        this.shadowsAwaitingPipelines.set(renderObject.camera, this.pipelineSequence)
      }
      return ready
    }
    // A render bundle records its draws once, so an object missing from it would stay missing.
    pipelines.updateForRender = renderObject => {
      if (renderObject.scene !== this.frameScene || internals._currentRenderBundle !== null) {
        return pipelines.getForRender(renderObject, null)
      }
      this.watched.get(renderObject.object)?.add(renderObject)
      compiling = renderObject
      try {
        return pipelines.getForRender(renderObject, sink)
      } finally {
        compiling = null
      }
    }
  }

  /** Creates how the frame scene’s passes project objects outside of loading, while warming and while streaming. */
  private createProjections() {
    const {drawing, hidden, hiddenFromView, shadowCameras, unculledCameras} = this
    const {standard} = drawing
    this.projectCulled = (object, camera, groupOrder, renderList, clippingContext) => {
      if ((!hidden.has(object) || unculledCameras.has(camera)) && (!hiddenFromView.has(object) || shadowCameras.has(camera))) {
        standard(object, camera, groupOrder, renderList, clippingContext)
      }
    }
    // A long floor can start at the player’s feet even when its mesh origin lies across the room.
    const nearest = new Vector3
    const distance = (object: Drawable) => perceptualDistance(this.eye, worldBounds(object).clampPoint(this.eye, nearest))
    const drawNew: Projection = (object, camera, groupOrder, renderList, clippingContext) => {
      this.warmObjects.getOrInsertComputed(object, () => new Set).add(camera)
      const {frustumCulled} = object
      object.frustumCulled = false
      try {
        standard(object, camera, groupOrder, renderList, clippingContext)
      } finally {
        object.frustumCulled = frustumCulled
      }
    }
    const gate = (object: Object3D, camera: Camera) => {
      // Left out until its turn, which keeps a shadow map rendering; its children still go their own way.
      if (shadowCameras.has(camera)) {
        this.gatedCameras.getOrInsertComputed(camera, () => new Set).add(object)
      } else {
        this.gatedObjects.add(object)
      }
    }
    const build: Projection = (object, camera, groupOrder, renderList, clippingContext) => {
      if (this.admit(object, camera, this.warming ? warmupBuildBudget : this.streamedBuildBudget)) {
        drawNew(object, camera, groupOrder, renderList, clippingContext)
      } else if (this.warming) {
        // Warming budgets the extra draws outside the frustum, never what the camera already sees.
        this.warmedFrame = -1
        standard(object, camera, groupOrder, renderList, clippingContext)
      } else {
        gate(object, camera)
      }
    }
    this.projectWarming = (object, camera, groupOrder, renderList, clippingContext) => {
      if (hidden.has(object) && !unculledCameras.has(camera)) {
        return
      }
      if (!object.visible || !object.layers.test(camera.layers) || !object.frustumCulled || !hasGeometry(object) || drawing.recordingBundle) {
        standard(object, camera, groupOrder, renderList, clippingContext)
        return
      }
      const cameras = this.warmObjects.get(object)
      if (!cameras && !this.withinBudget(warmupBuildBudget)) {
        this.warmedFrame = -1
        standard(object, camera, groupOrder, renderList, clippingContext)
      } else if (!cameras) {
        drawing.rank(distance(object), true, build, object, camera, groupOrder, renderList, clippingContext)
      } else if (!cameras.has(camera)) {
        // Once admitted, draw it once in each pass to request that pass’s pipelines too.
        drawNew(object, camera, groupOrder, renderList, clippingContext)
      } else if (!this.frameScene?.overrideMaterial) {
        // Shadow maps drawn while loading are redrawn once the shadow cache takes over.
        standard(object, camera, groupOrder, renderList, clippingContext)
      }
    }
    this.projectStreaming = (object, camera, groupOrder, renderList, clippingContext) => {
      const culled = hidden.has(object) && !unculledCameras.has(camera) || hiddenFromView.has(object) && !shadowCameras.has(camera)
      const cameras = this.warmObjects.get(object)
      // An object that skips frustum culling builds wherever it is drawn, but one in a hidden room needs its turn like any other.
      if (!object.visible || !object.layers.test(camera.layers) || !object.frustumCulled && !culled || !hasGeometry(object) || drawing.recordingBundle || cameras?.has(camera)) {
        if (!culled) {
          standard(object, camera, groupOrder, renderList, clippingContext)
        }
        return
      }
      const priority = this.streamPriority?.(object) ?? true
      this.streamFound = true
      this.streamPriorityFound ||= priority
      if (!(priority || this.streamRest) || !this.withinBudget(this.streamedBuildBudget)) {
        gate(object, camera)
        for (const child of object.children) {
          drawing.project(child, camera, groupOrder, renderList, clippingContext)
        }
      } else if (this.streamBudget === false) {
        // Everything eligible fits, so ranking it would only slow down unbudgeted captures.
        drawNew(object, camera, groupOrder, renderList, clippingContext)
      } else {
        drawing.rank(distance(object), priority, build, object, camera, groupOrder, renderList, clippingContext)
      }
    }
    this.installProjection()
  }

  /** Projection runs for every object of every pass of the frame scene, so outside of loading it does nothing but leave out {@link hidden}. */
  private installProjection() {
    const project = this.warming ? this.projectWarming : (this.streaming ? this.projectStreaming : this.projectCulled)
    if (project) {
      this.frameProjection = project
    }
  }

  /** Raises the color attachment limit for screen-space reflections, and for cinematic the sampled texture limit, to what the adapter offers, up to {@link wideColorAttachmentBytes} and {@link cinematicSampledTextures}, so GPUs with less still get a device. */
  private async requestLimits() {
    const {parameters} = this.backend as unknown as BackendInternals
    // Fast never builds the reflection MRT, so it needs no limits probe before Three requests its adapter.
    if (this.quality === 'fast' || parameters.device !== undefined || typeof navigator === 'undefined' || !('gpu' in navigator)) {
      return
    }
    // three requests the same GPU, so its device can get these limits.
    const adapter = await navigator.gpu.requestAdapter({powerPreference: parameters.powerPreference})
    if (!adapter) {
      return
    }
    parameters.requiredLimits.maxColorAttachmentBytesPerSample = Math.min(wideColorAttachmentBytes, adapter.limits.maxColorAttachmentBytesPerSample)
    if (this.quality === 'cinematic') {
      parameters.requiredLimits.maxSampledTexturesPerShaderStage = Math.min(cinematicSampledTextures, adapter.limits.maxSampledTexturesPerShaderStage)
    }
  }

  private startFrame(camera: Camera) {
    const {frameId} = this.internals._nodes.nodeFrame
    if (this.frame === frameId) {
      return
    }
    this.frame = frameId
    this.culledCamera = null
    this.warmedFrame = this.warming && this.warmupAdmissions === 0 ? frameId : -1
    if (this.warming) {
      this.warmup.frames++
      this.warmup.objects += this.warmupAdmissions
      this.warmup.buildMs += this.buildTime
    }
    if (this.streaming) {
      this.advanceStreaming()
    }
    this.warmupAdmissions = 0
    this.plannedBuildCost = 0
    this.buildTime = 0
    updateChangedMatrices(this.frameScene!, false)
    if (this.warming || this.streaming) {
      camera.getWorldPosition(this.eye)
    }
  }

  /** The first build always fits. At zero cost this also tells later passes not to rank candidates at all if the frame’s budget is already spent. */
  private withinBudget(budget: number, cost = 0) {
    return this.warmupAdmissions === 0 || this.buildTime < budget && this.plannedBuildCost + cost <= budget
  }
}

diffuseFillLights()
export const createGalleryRenderer = (options: WebgpuRendererOptions) => new GalleryRenderer(options)
