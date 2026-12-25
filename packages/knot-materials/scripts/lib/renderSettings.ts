import {fade, lerp} from 'math'

export const animationFrames = 120
const animationSeconds = 2
export const animationFps = animationFrames / animationSeconds

export const stillSize = 2048
export const closeupSize = [3840, 2160] as const
export const closeupDistanceScale = 0.5
export const closeupFov = 25
export const angleNames = ['0', '45', '90'] as const
export const angleRadians = [0, Math.PI / 4, Math.PI / 2] as const
export const distanceNames = ['near', 'far'] as const
export const distanceScales = [0.75, 1.8] as const
export const inspectionAnimationSeconds = 16
export const inspectionAnimationFrames = inspectionAnimationSeconds * animationFps
export const inspectionAnimationFrameOffset = 26
export const inspectionAnimationSize = 512
export const inspectionVideoSize = 1080
export const inspectionVideoRenderSize = 2048
export const inspectionNearDistanceScale = 0.5
export const inspectionNearTiltRadians = Math.PI / 12
export const inspectionFarTiltRadians = Math.PI / 6
export const inspectionAnimationOffsetSeconds = 13.5
export const previewBaseFov = 50
export const previewSupersampling = 2
export const previewFovForDistanceScale = (distanceScale: number) => previewBaseFov * (1 + Math.abs(Math.log2(distanceScale)) * 0.08)
/** camera turn around the knot on top of every frame’s `angle`, in radians */
export const previewAngleOffset = 0.18
/** camera distance at which a knot of this bounding radius, displacement included, fills the base FOV */
export const previewDistance = (radius: number) => Math.max(2.1, radius / Math.sin(previewBaseFov * Math.PI / 360) * 1.08)

export type RenderFrame = {
  angle: number
  distanceScale: number
  elevation?: number
  fov?: number
  seconds: number
  size: 'animation' | 'closeup' | 'still' | 'video'
}

/** output width and height of each frame size */
export const frameSizes = {
  animation: [inspectionAnimationSize, inspectionAnimationSize],
  closeup: closeupSize,
  still: [stillSize, stillSize],
  video: [inspectionVideoSize, inspectionVideoSize],
} as const satisfies Record<RenderFrame['size'], readonly [number, number]>

/** where a frame’s camera sits relative to the knot center it looks at, with the knot unturned, and its vertical FOV in degrees */
export const previewCamera = (frame: RenderFrame, baseDistance: number) => {
  const distance = baseDistance * frame.distanceScale
  const angle = previewAngleOffset + frame.angle
  const elevation = frame.elevation ?? 0
  const horizontalDistance = Math.cos(elevation) * distance
  return {
    fov: frame.fov ?? previewFovForDistanceScale(frame.distanceScale),
    position: [Math.sin(angle) * horizontalDistance, Math.sin(elevation) * distance, Math.cos(angle) * horizontalDistance] as [number, number, number],
  }
}

const assertFrameIndex = (index: number) => {
  if (!Number.isSafeInteger(index) || index < 0 || index >= animationFrames) {
    throw new RangeError(`Animation frame must be between 0 and ${animationFrames - 1}.`)
  }
}
const assertInspectionFrameIndex = (index: number) => {
  if (!Number.isSafeInteger(index) || index < 0 || index >= inspectionAnimationFrames) {
    throw new RangeError(`Inspection animation frame must be between 0 and ${inspectionAnimationFrames - 1}.`)
  }
}

export const angleAnimationFrame = (index: number): RenderFrame => {
  assertFrameIndex(index)
  return {
    angle: index / animationFrames * Math.PI * 2,
    distanceScale: 1,
    seconds: index / animationFps,
    size: 'animation',
  }
}

const transition = (from: number, to: number, seconds: number, start: number) => {
  const progress = fade((seconds - start) / animationSeconds)
  return lerp(from, to, progress)
}
const movementTilt = (seconds: number, start: number, direction: -1 | 1, strength: number) => {
  const progress = fade((seconds - start) / animationSeconds)
  return direction * strength * Math.sin(progress * Math.PI)
}
const inspectionDistanceScale = (seconds: number) => {
  const normal = 1
  if (seconds < 2) {
    return normal
  }
  if (seconds < 4) {
    return transition(normal, inspectionNearDistanceScale, seconds, 2)
  }
  if (seconds < 6) {
    return inspectionNearDistanceScale
  }
  if (seconds < 8) {
    return transition(inspectionNearDistanceScale, normal, seconds, 6)
  }
  if (seconds < 10) {
    return normal
  }
  const far = distanceScales.at(-1)!
  if (seconds < 12) {
    return transition(normal, far, seconds, 10)
  }
  if (seconds < 14) {
    return far
  }
  return transition(far, normal, seconds, 14)
}
const inspectionElevation = (seconds: number) => {
  if (seconds >= 2 && seconds < 4) {
    return movementTilt(seconds, 2, -1, inspectionNearTiltRadians)
  }
  if (seconds >= 6 && seconds < 8) {
    return movementTilt(seconds, 6, 1, inspectionNearTiltRadians)
  }
  if (seconds >= 10 && seconds < 12) {
    return movementTilt(seconds, 10, 1, inspectionFarTiltRadians)
  }
  if (seconds >= 14) {
    return movementTilt(seconds, 14, -1, inspectionFarTiltRadians)
  }
  return 0
}
const inspectionSpinHalfSeconds = [0.6, 1.4] as const
const inspectionSpinSeconds = inspectionSpinHalfSeconds[0] + inspectionSpinHalfSeconds[1]
const inspectionSpinBoundarySpeed = 1 / inspectionSpinSeconds
const inspectionSpinAngleOffset = Math.PI / 2
const inspectionAngle = (seconds: number) => {
  const turn = Math.floor(seconds / inspectionSpinSeconds)
  const turnSeconds = seconds - turn * inspectionSpinSeconds
  const isFastHalf = turnSeconds < inspectionSpinHalfSeconds[0]
  const halfSeconds = inspectionSpinHalfSeconds[isFastHalf ? 0 : 1]
  const halfStart = isFastHalf ? 0 : inspectionSpinHalfSeconds[0]
  const completedTurns = turn + (isFastHalf ? 0 : 0.5)
  const progress = (turnSeconds - halfStart) / halfSeconds
  // Keep turn-average boundary momentum while easing the fast and slow half-turns.
  const boundaryProgress = inspectionSpinBoundarySpeed * halfSeconds * progress
  const easedProgress = boundaryProgress + (0.5 - inspectionSpinBoundarySpeed * halfSeconds) * fade(progress)
  return (completedTurns + easedProgress) * Math.PI * 2 + inspectionSpinAngleOffset
}

export const inspectionAnimationFrame = (index: number): RenderFrame => {
  assertInspectionFrameIndex(index)
  const sourceIndex = (index + inspectionAnimationFrameOffset) % inspectionAnimationFrames
  const previewSeconds = sourceIndex / animationFps
  const choreographySeconds = (previewSeconds + inspectionAnimationOffsetSeconds) % inspectionAnimationSeconds
  return {
    angle: inspectionAngle(choreographySeconds),
    distanceScale: inspectionDistanceScale(choreographySeconds),
    elevation: inspectionElevation(choreographySeconds),
    seconds: previewSeconds,
    size: 'video',
  }
}

export const angleStillFrame = (index: number): RenderFrame => ({
  angle: angleRadians[index],
  distanceScale: 1,
  seconds: 0,
  size: 'still',
})

export const distanceStillFrame = (index: number): RenderFrame => ({
  angle: 0,
  distanceScale: distanceScales[index],
  seconds: 0,
  size: 'still',
})

export const closeupStillFrame = (): RenderFrame => ({
  angle: Math.PI / 4,
  distanceScale: closeupDistanceScale,
  seconds: 0,
  size: 'closeup',
  fov: closeupFov,
})
