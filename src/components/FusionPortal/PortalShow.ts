import type {ClimaxMoment} from '#src/lib/gallery/fusion/climax.ts'
import type {PortalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import type {AvatarPhase} from '#src/lib/gallery/fusion/feel.ts'
import type Fusion from '#src/lib/gallery/fusion/Fusion.ts'
import type {PortalPalette} from '#src/lib/gallery/fusion/PortalCore.ts'
import type Tether from '#src/lib/gallery/fusion/Tether.ts'
import type TetherTail from '#src/lib/gallery/fusion/TetherTail.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {GalleryRenderer} from '#src/lib/rendering/GalleryRenderer.ts'
import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {PartyShow} from '#src/party_effects/index.ts'
import type {Avatar} from './PortalLoading.ts'
import type {Camera} from 'three/webgpu'

import {clamp, smootherstep} from 'math'
import hsl from 'okhsl'
import {Color, Group, PointLight, Quaternion, Vector3} from 'three/webgpu'

import {portraitFrame} from '#src/frames/index.ts'
import playArcCrack from '#src/lib/audio/arcCrack.ts'
import FusionSound from '#src/lib/audio/FusionSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {beatReach, turnWarp} from '#src/lib/gallery/fusion/beat.ts'
import {chargeWarp, updateInhalation} from '#src/lib/gallery/fusion/charge.ts'
import {climaxMoment, confluence, impact, reboundWarp} from '#src/lib/gallery/fusion/climax.ts'
import {handedOver, portalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import feel, {avatarBlends} from '#src/lib/gallery/fusion/feel.ts'
import {isImage} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import {impactStrength, orbRippleRadius} from '#src/lib/gallery/fusion/impact/strike.ts'
import {introTether, warpIntro} from '#src/lib/gallery/fusion/intro.ts'
import {introOrbitRate, orbitAngle} from '#src/lib/gallery/fusion/orbit.ts'
import {momentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import portalShadow from '#src/lib/gallery/fusion/portalShadow.ts'
import PortalVisuals, {emberPalette, paletteOf} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {halfGlow} from '#src/lib/gallery/fusion/snap.ts'
import SnappedTether, {nodes} from '#src/lib/gallery/fusion/SnappedTether.ts'
import {follow} from '#src/lib/gallery/fusion/strand.ts'
import {bowAhead} from '#src/lib/gallery/fusion/tetherBow.ts'
import portraitObjects from '#src/lib/gallery/portraitObjects.ts'
import {resetImpact, screenImpact} from '#src/lib/rendering/screenImpact.ts'
import {shadowIntensityKey, softShadowKey} from '#src/lib/rendering/shadowPool.ts'
import {holdArtworkTexture} from '#src/lib/useArtworkTexture.ts'
import {shockwaveRing} from '#src/portal_rings/index.ts'
import {plainShockwaveSpeed} from '#src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

import PortalLoading from './PortalLoading.ts'
import ResultRehearsal from './ResultRehearsal.ts'
import Satellites from './Satellites.ts'

type Stage = 'brewing' | 'climax' | 'emerged' | 'fizzle'
type HeldImage = Avatar & {
  release: () => void
}

/** how far the portal’s light reaches, in meters */
const lightRange = 11
/** how much brighter the portal’s light shines than its envelope says, and up to how strong an envelope; it outshines the lamps around, so the shadows it casts read, but its flashes peak at 300 cd and don’t blind */
const lightBoost = {
  factor: 3,
  upTo: 60,
}
/** seconds the paint may start to peel off late, as its pipeline only just compiled, without holding up the first beat */
const forgiven = 0.1
const upright = new Vector3(0, 1, 0)
const hanging = new Quaternion
const spot = new Vector3
const middle = new Vector3
const seen = new Vector3
const aim = new Vector3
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
  /** the party effects its ingredients contributed, staged as the portal opens, so their pipelines compile during the intro, and bursting out around the result flipping out, when the feel has them */
  private readonly effects: ReadonlyArray<PartyShow>
  private readonly embers: PortalPalette
  private readonly fusion: Fusion
  private readonly images = new Map<Blob | string, HeldImage>
  /** whether the portal dealt the view a blow last frame */
  private impacting = false
  private last?: number
  /** seconds after the strike that the paint started to peel off, once its pipeline had compiled */
  private late = 0
  private readonly light = new PointLight(hsl.integer(0, 0, 100), 0, lightRange, 2)
  /** what of it still loads, until it told the fusion that all of it has */
  private loading?: PortalLoading
  private readonly paint: PortalPalette = {
    core: new Color,
    rim: new Color,
    swirl: new Color,
  }
  private readonly palette: PortalPalette
  private phase = 0
  /** whether the recoil of a fusion the player broke off has sounded */
  private recoiled = false
  /** the work the result flips out as, drawn ahead from the moment the portal starts to brew, which the result waits for */
  private readonly rehearsal: ResultRehearsal
  private readonly satellites: Satellites
  /** which turn of the images the disc showed last, which tells a new image surfacing from the last one still sinking */
  private shown?: 'result' | number
  /** what is left of each tether once the landing beat has snapped it, by its satellite’s orbit, worked out as it is first seen */
  private readonly snapped: Array<SnappedTether> = []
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

  /**
   * @param renderer tells once what the portal shows and what it draws ahead of the result draws, see {@link PortalLoading} and {@link ResultRehearsal}
   */
  constructor(fusion: Fusion, renderer?: GalleryRenderer) {
    this.fusion = fusion
    this.satellites = new Satellites(fusion)
    this.rehearsal = new ResultRehearsal(fusion, source => this.image(source), renderer)
    this.visuals = PortalVisuals.take(fusion.spec.looks.find((look): look is OrbContents => !isImage(look)))
    this.loading = new PortalLoading(this.visuals, renderer)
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
    this.root.add(this.visuals.root, this.light, this.rehearsal.root, ...this.effects.map(effect => effect.root))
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
    this.loading?.dispose()
    // Before the images it shows are let go of.
    this.rehearsal.dispose()
    for (const image of this.images.values()) {
      image.release()
    }
    this.images.clear()
    this.visuals.dispose()
  }

  /** Brings everything to `elapsed` seconds into the fusion, negative before its first beat, as `camera` sees it. */
  update(elapsed: number, camera?: Camera) {
    const {fusion, visuals} = this
    const {frame, outcome, timing} = fusion
    const delta = this.last === undefined ? 0 : clamp(elapsed - this.last, 0, 0.1)
    this.last = elapsed
    const since = fusion.sinceStrike()
    this.load(since)
    this.rehearsal.update(elapsed)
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
    // Until all of it has loaded, every part keeps drawing as it was made, see `PortalLoading`.
    if (!this.loading) {
      warpIntro(visuals.warp, elapsed, timing)
      const {charge} = envelope
      if (charge) {
        chargeWarp(visuals.warp, charge)
      }
      updateInhalation(visuals.inhalation, elapsed, timing, uniforms.radius.value, charge)
    }
    this.satellites.update(elapsed)
    middle.fromArray(frame.center)
    this.satellites.layer(camera, middle, uniforms.radius.value)
    for (const [index, {extent, toLocal}] of visuals.core.held.entries()) {
      this.satellites.solid(index, toLocal.value, extent.value)
    }
    if (!this.loading) {
      const spared = this.spared(elapsed)
      for (const [index, trail] of visuals.trails.entries()) {
        // Its head streams out of the satellite’s inside rather than its middle, which a work has in front of its image. Only the flight into the orbit leaves trails; the satellites spiral into the portal through the climax without any. What it has drawn stays in the air even once the portal hands the satellite back.
        trail.update(this.satellites.orbiting(index), frame, timing, elapsed, fusion)
        trail.energy.value *= spared
      }
      this.rebound(moment, elapsed, left, envelope.pulseSwell)
      // Once the room is bent as it will be, as they follow it.
      this.hold(elapsed)
    }
    this.impact(moment, elapsed, camera)
    this.light.intensity = (envelope.light + (lightBoost.factor - 1) * Math.min(envelope.light, lightBoost.upTo)) * feel.light
    this.flow(since, elapsed)
    // Its shadows fade in as it opens, from when and over as long as the feel has them, and fade out as the climax draws the satellites into the light, where they would sweep ever larger over the room, until when the feel has them gone; while there are none, before and after, it holds no slot of the shadow pool, which draws nothing for it.
    const shadow = envelope.shadow ?? 1
    this.light.userData.shadow = shadow > 0
    this.light.userData[shadowIntensityKey] = shadow
    this.strike(since)
    this.light.color.copy(this.paint.swirl).lerp(this.paint.rim, envelope.flash / 2)
    // Its score runs from the first beat, once that is known.
    if (!this.sound && this.stage === 'brewing' && fusion.begun) {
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

  /** The hung work’s paint `since` seconds after the strike, `elapsed` seconds into the fusion: peeling off, circling and contracting into the ball the portal opens in. The portal’s light comes over from the work with it. */
  private flow(since: number, elapsed: number) {
    const {fusion: {frame, spec: {looks, work}}, light, struck, visuals: {pigment}} = this
    middle.fromArray(frame.center)
    light.position.copy(middle)
    const held = this.satellites.orbiting(0)?.pose
    const position = held?.position ?? spot.fromArray(work.position)
    const {point} = struck ?? {point: work.position}
    const look = looks.at(0)
    pigment.update(since - this.late, elapsed, frame.center, {
      depth: portraitFrame(work.frame).imageDepth,
      height: work.height,
      width: work.width,
      image: look && isImage(look) ? this.image(look.source) : undefined,
      position,
      quaternion: held?.quaternion ?? hanging.setFromAxisAngle(upright, work.rotation),
      struck: [(point[0] - work.position[0]) * frame.tangent[0] + (point[2] - work.position[2]) * frame.tangent[2], point[1] - work.position[1]],
    })
    if (pigment.visible) {
      light.position.lerpVectors(position, middle, 0.2 + 0.8 * pigment.travelled)
      light.intensity += pigment.glow * feel.light
    }
  }

  /** The tethers `elapsed` seconds into the fusion, along with the room their satellites’ trails hang in: lashing out and pulling the satellites along until the landing beat snaps them, which leaves the portal’s halves to be sucked in and the satellites’ to trail off them like tails. */
  private hold(elapsed: number) {
    const {fusion: {frame, timing}, satellites, visuals: {core, tails, tethers, trails, warp}} = this
    const age = elapsed - timing.intro
    const gain = this.spared(elapsed)
    middle.fromArray(frame.center)
    for (const [index, tether] of tethers.entries()) {
      const tail = tails[index]
      // The room’s warp bends a solid work, which the scene draws before it, but not a glass orb.
      const bent = warp.visible && !satellites.orbiting(index)?.orbit.glass ? warp.uniforms : undefined
      for (const {uniforms} of [tether, tail]) {
        uniforms.clock.value = elapsed
        uniforms.disc.value = core.uniforms.radius.value
        uniforms.to.value.copy(middle)
        follow(uniforms, bent)
      }
      follow(trails[index].room, bent)
      const snapped = this.remains(index, age)
      tail.visible = snapped !== undefined
      if (snapped) {
        this.trail(tail, snapped, index, age, gain)
      }
      const shown = snapped ? this.suck(tether, snapped, age, gain) : this.tie(tether, index, elapsed)
      if (shown) {
        continue
      }
      tether.uniforms.energy.value = 0
      tether.bow.value.setScalar(0)
    }
  }

  /** The image, held in the artworks’ shared cache until the portal closes, once it is decoded. */
  private image(source: Blob | string) {
    let image = this.images.get(source)
    if (!image) {
      const {texture, release} = holdArtworkTexture(source)
      const held: HeldImage = {
        release,
        settled: false,
      }
      void texture.then(loaded => {
        held.texture = loaded
      }, () => {}).finally(() => {
        held.settled = true
      })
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

  /** Tells the fusion once the portal has loaded all it shows until it brews, `since` seconds after the strike, so its first beat falls. The paint only peels off once it draws itself, and if that came late, the beat leaves it the time to come over. */
  private load(since: number) {
    const {fusion, loading} = this
    if (!loading) {
      return
    }
    if (!fusion.begun && !loading.painted) {
      this.late = since
    }
    const avatars = fusion.spec.looks.filter(isImage).map(({source}) => {
      this.image(source)
      return this.images.get(source)!
    })
    // Asked in every frame, as it has the avatars upload.
    const loaded = loading.done(avatars) && fusion.pendingImages === 0
    if (fusion.begun || loaded && (this.late < forgiven || since - this.late >= feel.overture - feel.contraction)) {
      loading.dispose()
      this.loading = undefined
      fusion.begin()
    }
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

  /** What is left of the tether of orbit `index` `age` seconds after the landing beat, which snaps every one that holds something, while any of it is. */
  private remains(index: number, age: number) {
    const {fusion: {frame, timing}, satellites, snapped} = this
    const held = satellites.orbiting(index)
    if (!held || age < 0 || age >= feel.tailLinger) {
      return
    }
    snapped[index] ??= new SnappedTether(frame, timing, held, (elapsed, out) => satellites.poseAt(index, elapsed, out), feel.tailLinger)
    return snapped[index]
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
    const source = turning ? avatar?.source : image && this.fusion.result?.source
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

  /** How much a portal leaves of the tethers and the trails `elapsed` seconds into the fusion, 0 to 1: a fizzling one takes them along. */
  private spared(elapsed: number) {
    const {outcome, timing} = this.fusion
    return outcome?.kind === 'failure' ? 1 - smootherstep(0, timing.fizzle, elapsed - outcome.at) : 1
  }

  /** The strike that opened the fusion, `since` seconds after it: its ripple, and its crack once, as soon as it can sound. */
  private strike(since: number) {
    const {struck, visuals} = this
    visuals.ripple.update(struck ? since : 10)
    if (!struck?.silent) {
      return
    }
    const engine = SoundEngine.existing()
    if (engine && useGallery.getState().sound) {
      struck.silent = false
      // Too late, it would sound apart from the strike.
      if (since < 0.15) {
        playArcCrack(engine.world, struck.point, struck.strength)
      }
    }
  }

  /** Has the portal suck its half of a snapped tether in, `age` seconds after the snap, returning whether any of it is left. */
  private suck(tether: Tether, snapped: SnappedTether, age: number, gain: number) {
    const {bow, uniforms} = tether
    const gone = snapped.portalHalf(age, uniforms.from.value, bow.value)
    if (gone === undefined) {
      return false
    }
    tether.grip(undefined)
    uniforms.energy.value = halfGlow(age) * gain
    uniforms.flow.value = snapped.flow + age * 60
    uniforms.gone.value.set(gone, snapped.length * gone / snapped.torn)
    // Its torn end is white-hot.
    uniforms.knot.value = 0.55
    uniforms.slack.value = 0.06 + 4 * age
    uniforms.wave.value.setScalar(0)
    uniforms.width.value = 0.66
    return true
  }

  /** Has a whole tether hold the satellite of orbit `index` `elapsed` seconds into the fusion, returning whether it does. */
  private tie(tether: Tether, index: number, elapsed: number) {
    const {fusion: {frame, timing}, satellites} = this
    const {uniforms} = tether
    const center = satellites.centers[index]
    const held = center && introTether(index, elapsed, timing)
    if (!held) {
      return false
    }
    // Bowed, it enters the satellite from where it leads, not from the portal’s middle. Its knot sits inside the satellite rather than at its middle, which a work has in front of its image.
    bowAhead(frame, center, middle, held.bow, aim).multiplyScalar(2).addScaledVector(middle, 0.5).addScaledVector(center, 0.5)
    const grip = satellites.grip(index, aim)
    tether.grip(grip)
    uniforms.from.value.lerpVectors(middle, grip?.knot ?? center, held.reach)
    tether.lead(frame, held.bow, held.wave)
    uniforms.energy.value = held.glow
    uniforms.flow.value = held.flow
    uniforms.gone.value.set(0, 0)
    uniforms.knot.value = held.knot
    uniforms.slack.value = held.slack
    uniforms.width.value = held.width
    return true
  }

  /** Has the limp half of a snapped tether trail the satellite of orbit `index`, `age` seconds after the snap. */
  private trail(tail: TetherTail, snapped: SnappedTether, index: number, age: number, gain: number) {
    const {uniforms} = tail
    tail.lay(snapped, age, gain)
    // Slack as it is, it leaves the satellite wherever it hangs.
    tail.grip(this.satellites.grip(index, snapped.at(snapped.buried(age) * (nodes - 1), age, aim)))
    uniforms.flow.value = snapped.flow + 6 * (1 - Math.exp(-age * 3))
    uniforms.knot.value = 0.4 + 0.9 * Math.exp(-age * 2)
    uniforms.width.value = 0.62 - 0.1 * age / snapped.linger
  }
}
