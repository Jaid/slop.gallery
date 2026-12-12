import type {Node} from 'three/webgpu'

import {abs, cos, exp, float, mix, sin, smoothstep, vec2, vec3, vec4} from 'three/tsl'

import {bell, glowReach} from '#src/portal_rings/lib/ringNodes.ts'

import {dotRadius, spikeLength} from './lastSignal.ts'

/** The empty vortex takes on scanlines and a rolling band of light. Mix the two surfaces by coverage so no ghost rim lingers where the screen has pulled away. */
export function signalScreen(p: Node<'vec2'>, signal: Node<'vec4'>, body: Node<'vec3'>, alpha: Node<'float'>, swirl: Node<'color'>) {
  const {edge, still, takeover, xy} = deflection(p, signal)
  const t = signal.x
  const raster = cos(p.y.mul(147).add(t.mul(13))).mul(0.26).add(0.86)
  const screen = body.mul(raster).add(swirl.mul(bell(xy.y.add(sin(t.mul(8))), 0.21).mul(0.4)))
  const inside = smoothstep(0.03, -0.04, edge).mul(still)
  const coverage = mix(alpha, inside, takeover)
  return vec4(mix(body, screen, inside.mul(takeover).div(coverage.max(0.001))), coverage)
}

/** The two quads meet at the edge of the same screen. Keep a finite beam width when either deflection has gone. */
function deflection(p: Node<'vec2'>, signal: Node<'vec4'>) {
  const xy = p.div(signal.yz.max(vec2(0.006, 0.016)))
  return {
    xy,
    edge: xy.length().sub(1),
    still: smoothstep(0.51, 0.39, signal.x),
    takeover: smoothstep(0, 0.18, signal.x),
  }
}
/** The narrow hot center of a stroke and the softer glow around it. */
const filament = (distance: Node<'float'>, width: number) => bell(distance, width).add(exp(abs(distance).mul(-0.25 / width)).mul(0.35))
const pulse = (t: Node<'float'>, from: number, peak: number, to: number) => smoothstep(from, peak, t).mul(float(1).sub(smoothstep(peak, to, t)))

/** The portal’s glow draws the rim, then the three phosphors, which part a little as the beam flattens and converge at the middle for a last instant. */
export function signalLight(p: Node<'vec2'>, signal: Node<'vec4'>, glow: Node<'vec3'>, rim: Node<'color'>, swirl: Node<'color'>) {
  const {edge, still, takeover, xy} = deflection(p, signal)
  const t = signal.x
  const outline = rim.mul(filament(edge, 0.035).mul(still))
  const split = pulse(t, 0.13, 0.43, 0.78).mul(0.052)
  const line = p.y.add(sin(p.x.mul(4).add(t.mul(9))).mul(split).mul(0.37))
  const beam = vec3(filament(line.sub(split), 0.016), filament(line, 0.016), filament(line.add(split), 0.016))
  const lit = pulse(t, 0.29, 0.54, 0.85)
  const trace = beam.mul(smoothstep(1, 0.82, abs(xy.x))).mul(lit.mul(2.25))
  const tips = vec2(abs(p.x).sub(signal.y.max(0.006).mul(0.89)), line)
  const beads = mix(swirl, rim, 0.75).add(vec3(0.28)).mul(bell(tips.length(), 0.06).mul(lit.mul(2)))
  const flare = exp(abs(line).mul(-18).sub(abs(xy.x).mul(1.9))).mul(lit)
  // Diffraction spikes fade much faster across than along their length.
  const charge = signal.w
  const q = abs(p).div(charge.mul(spikeLength).max(0.001))
  const ray = (along: Node<'float'>, across: Node<'float'>) => exp(along.mul(-3).sub(across.mul(75)))
  const spike = ray(q.x, q.y).add(ray(q.y.mul(1.6), q.x))
  const star = mix(swirl, rim, charge).mul(spike.mul(2).add(bell(q.length(), 0.21).mul(0.45))).add(vec3(1).mul(bell(q.length(), dotRadius).mul(5)))
  const light = outline.add(trace).add(beads).add(swirl.mul(flare)).add(star.mul(smoothstep(0.65, 0.8, t)))
  return mix(glow, light, takeover).mul(smoothstep(1, 0.94, t)).mul(smoothstep(glowReach, 2.45, p.length()))
}
