import type {Brush} from './drawing.ts'
import type {Design} from './Vault.ts'

import renderCanvasTexture from 'canvas-textures/three'
import {float, mix, mx_noise_float, positionLocal, texture, vec3, vec4} from 'three/tsl'
import {DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, RepeatWrapping} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import {stainedGlassMarker} from '#src/lib/rendering/StainedGlassShadowNode.ts'

import {bladeCenter, corner, cornerScale, glassColumns, height, margin, paneScale, paper, span} from './Vault.ts'

/** An unbroken drawing all the way around, with a second strip for the squared-off corners. Vary pigment and burnish on the sphere itself, so no grain repeats even over matched borders. */
export function enamel(design: Design) {
  const map = cartoon(design.title, 4096, 1280, ctx => {
    ctx.scale(ctx.canvas.width / span, ctx.canvas.height / paper)
    ctx.translate(0, margin)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, -margin, span, height + 2 * margin)
    ctx.clip()
    design.vault(ctx)
    ctx.restore()
    ctx.save()
    ctx.translate(3, corner)
    ctx.scale(1, cornerScale)
    design.ceiling(ctx)
    ctx.restore()
    ctx.translate(bladeCenter, corner)
    design.blade?.(ctx)
  })
  const material = new MeshStandardNodeMaterial({side: DoubleSide})
  material.name = design.title
  const glaze = texture(map).rgb
  const daub = mx_noise_float(positionLocal.mul(vec3(13, 30, 18)))
  const wash = mx_noise_float(positionLocal.mul(3.2))
  const pigment = glaze.mul(wash.mul(0.28).add(daub.mul(0.2)).add(1))
  // The gold paint has a little body and stands proud of the ground.
  const leaf = glaze.r.sub(glaze.b).smoothstep(0.32, 0.7).mul(glaze.g.smoothstep(0.22, 0.5))
  material.colorNode = pigment
  material.roughnessNode = mix(float(0.76 - design.gloss * 0.56), float(0.39), leaf).add(daub.mul(0.11))
  const relief = daub.mul(0.00082).add(leaf.mul(0.00085))
  material.normalNode = heightNormal(design.relief ? relief.add(design.relief()) : relief)
  material.emissiveNode = pigment.mul(daylight.mul(0.41).add(0.23)).mul(leaf.mul(0.162).add(0.096))
  material.addEventListener('dispose', () => map.dispose())
  return material
}

/** One atlas, including the lead. The same picture goes into the color pass and the sun’s tinted shadow, without the backlighting in the latter. */
export function flashedGlass({glass, lights}: Design) {
  const map = cartoon('Flashed glass', 1920, 1280, ctx => {
    const width = ctx.canvas.width / glassColumns
    const depth = ctx.canvas.height / Math.ceil(lights / glassColumns)
    for (let i = 0; i < lights; i++) {
      ctx.save()
      ctx.translate(width * (i % glassColumns + 0.5), depth * (Math.floor(i / glassColumns) + 0.5))
      ctx.scale(width * paneScale, depth * paneScale)
      ctx.beginPath()
      ctx.rect(-0.5 / paneScale, -0.5 / paneScale, 1 / paneScale, 1 / paneScale)
      ctx.clip()
      glass(ctx, i)
      ctx.restore()
    }
  })
  const material = new MeshBasicNodeMaterial({side: DoubleSide})
  material.name = 'Flashed glass'
  const raw = texture(map).rgb
  const drift = mx_noise_float(positionLocal.mul(12))
  const trail = mx_noise_float(positionLocal.mul(vec3(42, 84, 48)).add(drift.mul(1.7)))
  const striae = drift.mul(0.49).add(trail.mul(visibleDetail(positionLocal.fwidth().length(), 0.038)).mul(0.46))
  const sky = daylight.mul(0.63).add(vec3(0.34, 0.43, 0.66))
  material.colorNode = raw.mul(striae.add(1).max(0.28).pow(2)).mul(sky)
  // Backlighting washes the glass out more than the light that falls through it. Keep the transmitted colors rich.
  material.castShadowNode = vec4(raw.pow(1.32).mul(1.35).min(1), stainedGlassMarker)
  material.addEventListener('dispose', () => map.dispose())
  return material
}

/** The cartoons are in meters, increasing upward. Keep their mip chains even in Fast: the drawings are seen at quite a slant from some parts of the room. */
function cartoon(name: string, width: number, rows: number, draw: (ctx: Brush) => void) {
  const map = renderCanvasTexture({
    name,
    width,
    height: rows,
    anisotropy: graphicsProfile.surfaceAnisotropy,
    retain: false,
    draw(ctx) {
      // The lead between the panes, and nothing shows through a gap in the drawing.
      ctx.fillRect(0, 0, width, rows)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      draw(ctx)
    },
  })
  map.wrapS = RepeatWrapping
  map.flipY = false
  return map
}
