import type {ClimaxMoment} from '#src/lib/gallery/fusion/climax.ts'
import type {PortalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import type {AvatarPhase} from '#src/lib/gallery/fusion/feel.ts'
import type Fusion from '#src/lib/gallery/fusion/Fusion.ts'
import type {PortalPalette} from '#src/lib/gallery/fusion/PortalCore.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {PartyShow} from '#src/party_effects/index.ts'
import type {Camera, NodeMaterial, Texture} from 'three/webgpu'

import {clamp} from 'math'
import hsl from 'okhsl'
import {Color, Group, Mesh, PlaneGeometry, PointLight, Vector3} from 'three/webgpu'

import {canvasMaterials} from '#src/canvas_materials/index.ts'
import {portraitFrame} from '#src/frames/index.ts'
import {frameSample} from '#src/frames/lib/frameGeometry.ts'
import playArcCrack from '#src/lib/audio/arcCrack.ts'
import FusionSound from '#src/lib/audio/FusionSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {beatReach, turnWarp} from '#src/lib/gallery/fusion/beat.ts'
import {chargeWarp, intakeTime} from '#src/lib/gallery/fusion/charge.ts'
import {climaxMoment, confluence, impact, reboundWarp} from '#src/lib/gallery/fusion/climax.ts'
import {handedOver, portalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import feel, {avatarBlends} from '#src/lib/gallery/fusion/feel.ts'
import {isImage} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import {impactStrength, orbRippleRadius} from '#src/lib/gallery/fusion/impact/strike.ts'
import {introTether, introTrail, warpIntro} from '#src/lib/gallery/fusion/intro.ts'
import {introOrbitRate, orbitAngle} from '#src/lib/gallery/fusion/orbit.ts'
import {momentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import portalShadow from '#src/lib/gallery/fusion/portalShadow.ts'
import PortalVisuals, {emberPalette, paletteOf} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import portraitObjects from '#src/lib/gallery/portraitObjects.ts'
import {resetImpact, screenImpact} from '#src/lib/rendering/screenImpact.ts'
import {shadowIntensityKey, softShadowKey} from '#src/lib/rendering/shadowPool.ts'
import {holdArtworkTexture} from '#src/lib/useArtworkTexture.ts'
import {shockwaveRing} from '#src/portal_rings/index.ts'
import {plainShockwaveSpeed} from '#src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

import Satellites from './Satellites.ts'

type Stage = 'brewing' | 'climax' | 'emerged' | 'fizzle'
type HeldImage = {
  release: () => void
  texture?: Texture<{
    height: number
    width: number
  }>
}

/** how far the portal’s light reaches, in meters */
const lightRange = 11
/** how much brighter the portal’s light shines than its envelope says, and up to how strong an envelope; it outshines the lamps around, so the shadows it casts read, but its flashes peak at 300 cd and don’t blind */
const lightBoost = {
  factor: 3,
  upTo: 60,
}
const middle = new Vector3
/** where a trail has its head this frame */
const trailHead = new Vector3
const seen = new Vector3
/** how far around the portal the climax’s warp drags the room in, in meters, less than the intro’s, so its pull stays clear of the screen’s edges */
const reboundReach = 3.2
/** seconds after the latest shockwave left the rim that the next one takes over, as the portal tells its glow when it foresees none to: far more than any lives */
const unforeseen = 1e4

/**
 * One fusion as the scene shows it: its portal, its light, its sound, the choreography of what orbits it and the effects its ingredients contributed, all following the fusion’s clock frame by frame.
 * The portal shows what the fusion has it show of each ingredient in turn: an image, or the contents of an orb, which fill its disc in an image’s stead, those of the first orb that shows any.
 * Disposing it hands back whatever still orbits, stops its sound and lets go of the images it showed.
 */
export default class PortalShow {
  readonly root = new Group
  /** an image on the canvas material the result will be on, shrunk to nothing, see {@link rehearseCanvas} */
  private canvasRehearsal?: Mesh<PlaneGeometry, NodeMaterial>
  /** the party effects its ingredients contributed, staged as the portal opens, so their pipelines compile during the intro, and bursting out around the result flipping out, when the feel has them */
  private readonly effects: ReadonlyArray<PartyShow>
  private readonly embers: PortalPalette
  private readonly fusion: Fusion
  private readonly images = new Map<Blob | string, HeldImage>
  /** whether the portal dealt the view a blow last frame */
  private impacting = false
  private last?: number
  private readonly light = new PointLight(hsl.integer(0, 0, 100), 0, lightRange, 2)
  private readonly paint: PortalPalette = {
    core: new Color,
    rim: new Color,
    swirl: new Color,
  }
  private readonly palette: PortalPalette
  private phase = 0
  /** whether the recoil of a fusion the player broke off has sounded */
  private recoiled = false
  /** the frame the result will wear, shrunk to nothing, see {@link rehearseFrame} */
  private rehearsal?: Mesh
  private readonly satellites: Satellites
  /** which turn of the images the disc showed last, which tells a new image surfacing from the last one still sinking */
  private shown?: 'result' | number
  private sound?: FusionSound
  private stage: Stage = 'brewing'
  /** the strike that opened it: where, how hard and whether its crack still has to sound */
  private readonly struck?: {
    point: Vec3
    silent: boolean
    strength: number
  }
  private turn = -1
  private readonly visuals: PortalVisuals

  constructor(fusion: Fusion) {
    this.fusion = fusion
    this.satellites = new Satellites(fusion)
    this.visuals = PortalVisuals.take(fusion.spec.looks.find((look): look is OrbContents => !isImage(look)))
    // An orb’s contents stand in the portal as in the orb, upright, facing out of the wall.
    this.visuals.core.uniforms.contentsFront.value.fromArray(fusion.frame.normal)
    this.palette = paletteOf(fusion.spec.color)
    this.embers = paletteOf()
    this.embers.core.set(emberPalette.core)
    this.embers.swirl.set(emberPalette.swirl)
    this.embers.rim.set(emberPalette.rim)
    this.visuals.place(fusion.frame, fusion.spec.color)
    this.light.position.fromArray(fusion.frame.center)
    this.light.name = 'fusion-light'
    // The fusion’s mood darkens and cools the light around it, but its own glow shines on in the portal’s colors.
    this.light.userData.untinted = true
    // The work and what was thrown into it sweep huge shadows over the walls and floor as they orbit and whirl, as long as it is among the shadow pool’s nearest lights, from when they fade in as it opens until the climax has faded them out (see `update`).
    this.light.userData.shadow = true
    this.light.userData[softShadowKey] = portalShadow
    this.root.name = `fusion-${fusion.id}`
    this.effects = fusion.spec.effects.map(effect => effect.stage(fusion.frame))
    this.root.add(this.visuals.root, this.light, ...this.effects.map(effect => effect.root))
    const {impact: opening, partner, work} = fusion.spec
    if (opening) {
      const strength = impactStrength(opening.speed)
      const group = portraitObjects.get(work.id)?.group
      if (group) {
        this.visuals.ripple.place(group, portraitFrame(work.frame).front, opening.center, strength, partner.kind === 'item' && partner.orb ? orbRippleRadius : undefined)
      }
      this.struck = {
        point: opening.center,
        strength,
        silent: true,
      }
    }
  }

  dispose() {
    if (this.impacting) {
      resetImpact()
    }
    this.satellites.dispose()
    this.sound?.stop()
    for (const effect of this.effects) {
      effect.dispose()
    }
    this.canvasRehearsal?.geometry.dispose()
    this.canvasRehearsal?.material.dispose()
    for (const image of this.images.values()) {
      image.release()
    }
    this.images.clear()
    this.visuals.dispose()
    // The frame’s materials are shared by every work wearing it.
    this.rehearsal?.geometry.dispose()
  }

  /** Brings everything to `elapsed` seconds into the fusion, as `camera` sees it. */
  update(elapsed: number, camera?: Camera) {
    const {fusion, visuals} = this
    const {frame, outcome, timing} = fusion
    const delta = this.last === undefined ? 0 : clamp(elapsed - this.last, 0, 0.1)
    this.last = elapsed
    this.rehearsal ??= this.rehearseFrame()
    this.canvasRehearsal ??= this.rehearseCanvas()
    const images = fusion.spec.looks.length
    const envelope = portalEnvelope(elapsed, outcome, fusion.emergedAt, timing, images, fusion.canceledAt)
    const moment = climaxMoment(elapsed, outcome, fusion.emergedAt, timing)
    this.confluence(moment, envelope)
    this.phase = (this.phase + envelope.spin * delta) % (Math.PI * 2000)
    // Colors die down to embers while it fizzles.
    this.paint.core.lerpColors(this.palette.core, this.embers.core, envelope.embers)
    this.paint.swirl.lerpColors(this.palette.swirl, this.embers.swirl, envelope.embers)
    this.paint.rim.lerpColors(this.palette.rim, this.embers.rim, envelope.embers)
    visuals.paint(this.paint)
    const {uniforms} = visuals.core
    const radiusOf = (size: number) => frame.radius * feel.size * size
    // Keep the emission radius as the shader’s unit. For a linked ring, travel folds the disc’s change in size into the zoom.
    const left = radiusOf(envelope.pulseSize)
    uniforms.waveRadius.value = left
    const ring = envelope.pulseMoment ? momentRings[envelope.pulseMoment] : shockwaveRing
    const {speed, zoom} = ring.travel(envelope.pulse, envelope.pulseWay ?? ring.ownWay(plainShockwaveSpeed), envelope.pulseSwell)
    uniforms.shockwaveSpeed.value = speed
    uniforms.waveZoom.value = zoom
    // It lives as long as its moment’s portal ring by itself, or until the next one, as far as the portal foresees it, takes over, dying away its own way before.
    const life = ring.lifetime * (envelope.pulseLife ?? 1)
    uniforms.pulseLife.value = life
    uniforms.pulseUntil.value = handedOver(elapsed, outcome, fusion.emergedAt, timing, images, fusion.canceledAt, life) ?? unforeseen
    uniforms.energy.value = envelope.energy
    uniforms.lens.value = envelope.lens
    uniforms.flash.value = envelope.flash
    uniforms.pulse.value = envelope.pulse
    uniforms.pulseStrength.value = envelope.pulseStrength
    uniforms.pulseBeat.value = envelope.beatPulse ?? 0
    uniforms.pulseMoment.value = envelope.pulseMoment ? ringMoments.indexOf(envelope.pulseMoment) + 1 : 0
    const {signal} = envelope
    visuals.core.setDisc(radiusOf(signal?.unit ?? envelope.size), signal)
    uniforms.flare.value = envelope.flare ?? 0
    uniforms.split.value = envelope.split ?? 0
    uniforms.stirStrength.value = feel.stir
    // The vortex keeps every whip of the beats, so it never jumps back.
    uniforms.phase.value = this.phase + (envelope.whipped ?? 0)
    uniforms.clock.value = elapsed
    this.show(envelope, elapsed < timing.intro ? 'introduction' : 'brewing')
    const sparks = visuals.sparks.uniforms
    sparks.amount.value = feel.sparks
    sparks.size.value = feel.sparkSize
    sparks.radius.value = frame.radius * feel.size
    sparks.clock.value = elapsed * feel.sparkSpeed
    sparks.energy.value = envelope.size > 0.05 ? envelope.energy * (1 - envelope.embers) * feel.sparkGlow : 0
    sparks.burst.value = envelope.burst * feel.sparkSpeed
    sparks.burstStrength.value = envelope.burstStrength * feel.sparkGlow
    warpIntro(visuals.warp, elapsed, timing)
    const {charge} = envelope
    if (charge) {
      chargeWarp(visuals.warp, charge)
    }
    const intake = charge ? intakeTime(charge, timing, visuals.inhalation.design) : elapsed
    visuals.inhalation.update(intake, timing, uniforms.radius.value, charge ? 1 + 0.52 * charge.heat + 0.4 * charge.pinch : 1)
    this.satellites.update(elapsed)
    middle.fromArray(frame.center)
    for (const [index, tether] of visuals.tethers.entries()) {
      const center = this.satellites.centers[index]
      const held = center && introTether(index, elapsed, timing)
      tether.uniforms.energy.value = held ? held.glow : 0
      if (!held) {
        continue
      }
      // Its knot sits inside the satellite rather than at its middle, which a work has in front of its image.
      const grip = this.satellites.grip(index, middle)
      tether.grip(grip)
      tether.uniforms.clock.value = elapsed
      tether.uniforms.flow.value = held.flow
      tether.uniforms.knot.value = held.knot
      tether.uniforms.slack.value = held.slack
      tether.uniforms.width.value = held.width
      tether.uniforms.to.value.copy(middle)
      tether.uniforms.from.value.lerpVectors(middle, grip?.knot ?? center, held.reach)
    }
    for (const [index, trail] of visuals.trails.entries()) {
      // Its head streams out of the satellite’s inside rather than its middle, which a work has in front of its image. Only the intro leaves trails of silk; the satellites spiral into the portal through the climax without any.
      const head = this.satellites.middle(index, trailHead)
      const blazing = head && introTrail(index, elapsed, timing)
      trail.uniforms.energy.value = blazing ? blazing.energy : 0
      if (!head || !blazing) {
        continue
      }
      trail.follow(frame, head, blazing.reach)
      trail.uniforms.clock.value = elapsed
      trail.uniforms.length.value = blazing.length
      trail.uniforms.width.value = blazing.width
    }
    this.rebound(moment, elapsed, left, envelope.pulseSwell)
    this.impact(moment, elapsed, camera)
    this.light.intensity = (envelope.light + (lightBoost.factor - 1) * Math.min(envelope.light, lightBoost.upTo)) * feel.light
    // Its shadows fade in as it opens, from when and over as long as the feel has them, and fade out as the climax draws the satellites into the light, where they would sweep ever larger over the room, until when the feel has them gone; while there are none, before and after, it holds no slot of the shadow pool, which draws nothing for it.
    const shadow = envelope.shadow ?? 1
    this.light.userData.shadow = shadow > 0
    this.light.userData[shadowIntensityKey] = shadow
    this.strike(elapsed)
    this.light.color.copy(this.paint.swirl).lerp(this.paint.rim, envelope.flash / 2)
    if (!this.sound && this.stage === 'brewing') {
      this.sound = this.listen()
    }
    const orbit = elapsed < timing.intro ? introOrbitRate(elapsed, timing) : (orbitAngle(0, elapsed, this.climax()) - orbitAngle(0, elapsed - 0.01, this.climax())) / 0.01
    this.cue(elapsed, envelope.image && 'turn' in envelope.image ? envelope.image.turn : undefined)
    this.sound?.update({
      energy: envelope.energy,
      orbit,
      spin: envelope.spin,
    })
    const audio = this.audio()
    const bursting = fusion.effectsAt()
    for (const effect of this.effects) {
      effect.update(bursting === undefined ? -1 : elapsed - bursting, audio)
    }
  }

  /** where the portal sounds: on the sound engine, once the player’s first click made it, while the sound is on */
  private audio() {
    const engine = SoundEngine.existing()
    return engine && useGallery.getState().sound ? engine : undefined
  }

  private climax() {
    const {outcome, timing} = this.fusion
    return outcome?.kind === 'success' ? {
      at: outcome.at,
      duration: timing.climax,
    } : undefined
  }

  /** Marbled confluence: through the climax the disc marbles what it showed of two or more ingredients together, their images and the contents of an orb, while the result crystallizes out of them, instead of the last of them sinking away before the result surfaces. */
  private confluence(moment: ClimaxMoment, envelope: PortalEnvelope) {
    const {core} = this.visuals
    const state = this.fusion.spec.looks.length > 1 ? confluence(moment) : undefined
    core.uniforms.contentsArm.value = -1
    if (!state) {
      core.uniforms.marble.value = 0
      return
    }
    let count = 0
    for (const look of this.fusion.spec.looks.slice(0, core.ingredients.length)) {
      if (!isImage(look)) {
        // The contents pour into arms of their own, which the portal’s filling paints, once it can.
        if (look === core.contents && core.canFill && core.uniforms.contentsArm.value < 0) {
          core.uniforms.contentsArm.value = count
          count++
        }
        continue
      }
      const loaded = this.image(look.source)
      if (!loaded) {
        continue
      }
      core.ingredients[count].show(loaded, look.crop, feel.avatars.brewing.room)
      count++
    }
    core.uniforms.ingredientCount.value = Math.max(count, 1)
    core.uniforms.marble.value = count > 1 ? state.marble : 0
    core.uniforms.crystal.value = state.crystal
    envelope.image = {
      result: true,
      clarity: state.clarity,
    }
  }

  /** Plays the sound of whatever began since the last frame: a new image, the recoil of a fusion the player broke off, the climax, the result or the fizzle. */
  private cue(elapsed: number, turn: number | undefined) {
    const {fusion, sound} = this
    const {outcome, timing} = fusion
    if (fusion.canceledAt !== undefined && !this.recoiled) {
      this.recoiled = true
      sound?.recoil()
    }
    // The climax or the fizzle takes over from the moment the outcome is due, so no image starts surfacing with a bell of its own right as it begins.
    let stage: Stage = 'brewing'
    if (fusion.emergedAt !== undefined) {
      stage = 'emerged'
    } else if (outcome?.kind === 'success' && elapsed >= outcome.at) {
      stage = 'climax'
    } else if (outcome?.kind === 'failure' && elapsed >= outcome.at) {
      stage = 'fizzle'
    }
    if (stage !== this.stage) {
      this.stage = stage
      if (stage === 'climax') {
        sound?.climax(Math.max(0.1, outcome!.at + timing.climax - elapsed))
      } else if (stage === 'emerged') {
        sound?.emerge()
      } else if (stage === 'fizzle') {
        sound?.fizzle(timing.fizzle)
      }
    }
    if (stage === 'brewing' && turn !== undefined && turn !== this.turn) {
      this.turn = turn
      sound?.surface(turn)
    }
  }

  /** The image, held in the artworks’ shared cache until the portal closes, once it is decoded. */
  private image(source: Blob | string) {
    let image = this.images.get(source)
    if (!image) {
      const {texture, release} = holdArtworkTexture(source)
      const held: HeldImage = {release}
      void texture.then(loaded => {
        held.texture = loaded
      }, () => {})
      image = held
      this.images.set(source, image)
    }
    return image.texture
  }

  /** Impact frame: the blow the view takes through the climax and as the result flips out, as `camera` sees the portal. */
  private impact(moment: ClimaxMoment, elapsed: number, camera?: Camera) {
    const blow = camera && impact(moment, camera.getWorldPosition(seen).distanceTo(middle.fromArray(this.fusion.frame.center)))
    if (!blow) {
      if (this.impacting) {
        this.impacting = false
        resetImpact()
      }
      return
    }
    this.impacting = true
    seen.fromArray(this.fusion.frame.center).project(camera)
    // Behind the camera, the ring would run out from a mirrored point.
    const ahead = seen.z < 1
    screenImpact.center.value.set(seen.x * 0.5 + 0.5, 0.5 - seen.y * 0.5)
    screenImpact.aberration.value = blow.aberration
    screenImpact.bloom.value = blow.bloom
    screenImpact.cap.value = blow.cap
    screenImpact.punch.value = blow.punch
    screenImpact.ring.value = blow.ring
    screenImpact.ringStrength.value = ahead ? blow.ringStrength : 0
    screenImpact.shake.value.set((Math.sin(elapsed * 83) + Math.sin(elapsed * 47.3 + 1)) / 2, (Math.sin(elapsed * 71.7 + 2) + Math.sin(elapsed * 39.1 + 3)) / 2).multiplyScalar(blow.shake)
  }

  /** The portal’s sound, once the player’s first click made the sound engine and while the sound is on; it can only start while the portal still brews. */
  private listen() {
    const audio = this.audio()
    if (!audio) {
      return
    }
    const {fusion} = this
    const sound = new FusionSound(audio, fusion.frame.center)
    const elapsed = fusion.elapsed()
    sound.open(fusion.timing, fusion.spec.latches, elapsed)
    sound.inhale(this.visuals.inhalation.design, fusion.timing, elapsed).catch(reportError)
    return sound
  }

  /** Implosion and rebound: the warp drags the room in through the climax and blasts it out as the result flips out, or bends it a little on the beats, `elapsed` seconds into the fusion, a beat’s riding the latest shockwave out of the disc it left, `left` meters in radius, which the disc is `swell` times as big as now. */
  private rebound(moment: ClimaxMoment, elapsed: number, left: number, swell: number) {
    const {fusion: {outcome, timing}, visuals} = this
    const rebound = reboundWarp(moment)
    const state = rebound ?? turnWarp(elapsed, timing, outcome?.at, left, swell)
    if (!state) {
      return
    }
    const {warp} = visuals
    warp.visible = true
    const {uniforms} = warp
    uniforms.reach.value = rebound ? reboundReach : beatReach
    uniforms.chroma.value = state.chroma
    uniforms.darkness.value = state.darkness
    uniforms.front.value = state.front
    uniforms.pull.value = state.pull
    uniforms.ripple.value = state.ripple
    uniforms.twist.value = state.twist
  }

  /**
   * Draws the hung portrait’s image on the canvas material the result will be on, if any, once the image is decoded, at a scale of 0 like {@link rehearseFrame}, as `Portrait` draws it, so its pipelines compile while the portal brews instead of the result flipping out flat and only taking its finish seconds later.
   * Every image on a canvas material shares its pipelines, unless the material measures something by the size of the work, which the result may not share.
   */
  private rehearseCanvas() {
    const {frame: portal, resultCanvasMaterial: kind, spec} = this.fusion
    const look = spec.looks.at(0)
    const texture = kind && look && isImage(look) ? this.image(look.source) : undefined
    if (!kind || !texture) {
      return
    }
    const {width, height} = spec.work
    const mesh = new Mesh(new PlaneGeometry(width, height), canvasMaterials[kind].createMaterial(texture, {
      width,
      height,
    }))
    mesh.name = 'fusion-canvas-rehearsal'
    mesh.castShadow = true
    mesh.frustumCulled = false
    mesh.position.fromArray(portal.center)
    mesh.scale.setScalar(0)
    this.root.add(mesh)
    return mesh
  }

  /**
   * Draws the frame the result will wear in every pass from the portal’s first frame on, at a scale of 0, so it covers no pixel, and as `Portrait` draws it, so its pipelines compile in the background while the portal brews; otherwise the result would flip out as a bare image and only get its frame seconds later.
   * The director rolls the frame as the portal opens, before this first runs.
   */
  private rehearseFrame() {
    const {frame: portal, resultFrame} = this.fusion
    const frame = portraitFrame(resultFrame)
    const mesh = new Mesh(frameSample(frame.materials.length), frame.materials)
    mesh.name = 'fusion-frame-rehearsal'
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.position.fromArray(portal.center)
    mesh.scale.setScalar(0)
    this.root.add(mesh)
    return mesh
  }

  /** Shows what the envelope asks for, magnified or whipped around as it says: an ingredient’s image, framed as the feel has the avatars of the `phase` it shows in, or the result, once its image is decoded, or the contents of an orb, which fill the disc as they are. */
  private show({image, twist, zoom}: PortalEnvelope, phase: AvatarPhase) {
    const {core} = this.visuals
    // Only what shows of an ingredient is magnified or whipped around on the beat; the result has its own ways.
    const turning = image !== undefined && !('result' in image)
    core.uniforms.zoom.value = turning ? zoom ?? 0 : 0
    core.uniforms.twist.value = turning ? twist ?? 0 : 0
    const look = turning ? this.fusion.spec.looks[image.index] : undefined
    const avatar = look && isImage(look) ? look : undefined
    const source = turning ? avatar?.source : image && this.fusion.result
    const texture = source === undefined ? undefined : this.image(source)
    // The contents only show once the filling can paint them; until then, their turn shows the vortex alone.
    const contents = look !== undefined && look === core.contents && core.canFill
    // The filling paints the disc’s picture wherever the contents show in it: in their own turn, as far as it is any clear, or poured into the confluence.
    core.filled = contents && image!.clarity > 0 || core.uniforms.marble.value > 0 && core.uniforms.contentsArm.value >= 0
    if (!image || !texture && !contents) {
      core.uniforms.clarity.value = 0
      return
    }
    // Neither the result nor an orb inherits the last ingredient’s crop or framing.
    const framing = avatar && feel.avatars[phase]
    core.image.show(texture, avatar?.crop, framing?.room)
    core.uniforms.avatarReach.value = framing?.reach ?? 1
    core.uniforms.avatarFeather.value = framing?.feather ?? 0.2
    core.uniforms.avatarOpacity.value = framing?.opacity ?? 1
    core.uniforms.avatarBlend.value = framing ? avatarBlends.indexOf(framing.blend) : 0
    const {clarity, spherical, surfacing} = core.uniforms
    const turn = 'result' in image ? 'result' : image.turn
    // The result comes and goes spherized, so it never looks like just another of the images.
    spherical.value = Number(turn === 'result')
    if (turn !== this.shown) {
      // A new image can only surface.
      this.shown = turn
      surfacing.value = 1
    } else if (image.clarity !== clarity.value) {
      // Which way it was headed stays while it rests.
      surfacing.value = Number(image.clarity > clarity.value)
    }
    clarity.value = image.clarity
  }

  /** The strike that opened the fusion, `elapsed` seconds after it: its ripple, and its crack once, as soon as it can sound. */
  private strike(elapsed: number) {
    const {struck, visuals} = this
    visuals.ripple.update(struck ? elapsed : 10)
    if (!struck?.silent) {
      return
    }
    const engine = SoundEngine.existing()
    if (engine && useGallery.getState().sound) {
      struck.silent = false
      // Too late, it would sound apart from the strike.
      if (elapsed < 0.15) {
        playArcCrack(engine.world, struck.point, struck.strength)
      }
    }
  }
}
