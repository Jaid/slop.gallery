import type {Controls, GameProps, GameRenderer, GameWrapperProps, GameWrappers} from '../src/main.ts'
import type {ComponentProps, ReactElement, ReactNode} from 'react'

import {expect, test} from 'bun:test'

import {Canvas} from '@react-three/fiber'
import {Physics} from '@react-three/rapier'
import {createContext, createRef, isValidElement, use} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import KeyboardControls from '../src/KeyboardControls.tsx'
import createGame, {WebgpuRenderer} from '../src/main.ts'
import RendererShadows from '../src/RendererShadows.tsx'

function element<Props>(node: ReactNode): ReactElement<Props> {
  if (!isValidElement<Props>(node)) {
    throw new Error('Expected a React element.')
  }
  return node
}
function canvas(props: GameProps = {}) {
  const result = element<ComponentProps<typeof Canvas>>(createGame(props))
  expect(result.type).toBe(Canvas)
  return result
}
/** The world inside Canvas, below the renderer settings Game always installs. */
function sceneOf(props: GameProps = {}) {
  return settings(canvas(props)).props.children
}
function settings(result: ReactElement<ComponentProps<typeof Canvas>>) {
  const shadows = element<ComponentProps<typeof RendererShadows>>(result.props.children)
  expect(shadows.type).toBe(RendererShadows)
  return shadows
}
function Outer({children}: GameWrapperProps) {
  return <section>{children}</section>
}
function Inner({children}: GameWrapperProps) {
  return <article>{children}</article>
}
const onCreated = () => {}
test('Canvas receives children and native props without requiring any gallery provider', () => {
  const children = <group />
  const camera = {position: [0, 2, 5] as [number, number, number]}
  const ref = createRef<HTMLCanvasElement>()
  const result = canvas({
    children,
    camera,
    ref,
    onCreated,
    shadows: false,
    dpr: 1,
    frameloop: 'demand',
    id: 'game',
  })
  expect(settings(result).props).toEqual({
    children,
    shadows: false,
  })
  expect(result.props.camera).toBe(camera)
  expect(result.props.ref).toBe(ref)
  expect(result.props.onCreated).toBe(onCreated)
  expect(result.props).not.toHaveProperty('shadows')
  expect(result.props).toMatchObject({
    dpr: 1,
    frameloop: 'demand',
    id: 'game',
  })
  expect(result.props).not.toHaveProperty('physics')
  expect(result.props).not.toHaveProperty('controls')
  expect(result.props).not.toHaveProperty('wrapper')
  expect(result.props).not.toHaveProperty('sceneWrapper')
})
test('physics is opt-in and true uses Earth gravity', () => {
  const children = <group />
  for (const physics of [undefined, false]) {
    expect(sceneOf({
      children,
      physics,
    })).toBe(children)
  }
  const world = element<ComponentProps<typeof Physics>>(sceneOf({
    children,
    physics: true,
  }))
  expect(world.type).toBe(Physics)
  expect(world.props.gravity).toEqual([0, -9.81, 0])
  expect(world.props.children).toBe(children)
})
test('physics options pass through, including an empty options object', () => {
  const children = <group />
  const physics = {
    gravity: [0, 0, 0] as [number, number, number],
    paused: true,
    timeStep: 'vary' as const,
  }
  const world = element<ComponentProps<typeof Physics>>(sceneOf({
    children,
    physics,
  }))
  expect(world.type).toBe(Physics)
  expect(world.props).toEqual({
    ...physics,
    children,
  })
  expect(element(sceneOf({physics: {}})).type).toBe(Physics)
})
test('keyboard controls surround outer wrappers so both render roots can access actions', () => {
  const controls = {jump: 'Space'}
  const result = element<ComponentProps<typeof KeyboardControls>>(createGame({
    controls,
    wrapper: Outer,
  }))
  expect(result.type).toBe(KeyboardControls)
  expect(result.props.controls).toBe(controls)
  const outer = element<GameWrapperProps>(result.props.children)
  expect(outer.type).toBe(Outer)
  expect(element(outer.props.children).type).toBe(Canvas)
})
test('omitted controls skip KeyboardControls without removing supplied wrappers', () => {
  const children = <group />
  expect(sceneOf({children})).toBe(children)
  const outer = element<GameWrapperProps>(createGame({
    children,
    wrapper: Outer,
    sceneWrapper: Inner,
    physics: true,
  }))
  expect(outer.type).toBe(Outer)
  const wrappedCanvas = element<ComponentProps<typeof Canvas>>(outer.props.children)
  expect(wrappedCanvas.type).toBe(Canvas)
  const inner = element<GameWrapperProps>(settings(wrappedCanvas).props.children)
  expect(inner.type).toBe(Inner)
  const world = element<ComponentProps<typeof Physics>>(inner.props.children)
  expect(world.type).toBe(Physics)
  expect(world.props.children).toBe(children)
})
test('single wrappers and readonly lists nest first-to-last without mutating the caller', () => {
  const wrappers = Object.freeze([Outer, Inner]) satisfies GameWrappers
  const result = element<GameWrapperProps>(createGame({wrapper: wrappers}))
  expect(result.type).toBe(Outer)
  const inner = element<GameWrapperProps>(result.props.children)
  expect(inner.type).toBe(Inner)
  expect(element(inner.props.children).type).toBe(Canvas)
  expect(wrappers).toEqual([Outer, Inner])
  expect(element<GameWrapperProps>(createGame({wrapper: Outer})).type).toBe(Outer)
  expect(element(createGame({wrapper: []})).type).toBe(Canvas)
})
test('scene wrappers run inside Canvas but outside Physics', () => {
  const children = <group />
  const outer = element<GameWrapperProps>(sceneOf({
    children,
    physics: true,
    sceneWrapper: [Outer, Inner],
  }))
  expect(outer.type).toBe(Outer)
  const inner = element<GameWrapperProps>(outer.props.children)
  expect(inner.type).toBe(Inner)
  const world = element<ComponentProps<typeof Physics>>(inner.props.children)
  expect(world.type).toBe(Physics)
  expect(world.props.children).toBe(children)
  expect(sceneOf({
    children,
    sceneWrapper: [],
  })).toBe(children)
})
const Dependency = createContext('missing')
function Inject({children}: GameWrapperProps) {
  return <Dependency value='injected'><span>before</span>{children}<span>after</span></Dependency>
}
function Consume() {
  return <span>{use(Dependency)}</span>
}
test('scene wrappers can inject dependencies and ordered sibling content', () => {
  const scene = sceneOf({
    sceneWrapper: [Inject, Inner],
    children: <Consume />,
  })
  expect(renderToStaticMarkup(scene)).toBe('<span>before</span><article><span>injected</span></article><span>after</span>')
})
test('quality-like prop updates keep renderer and wrapper component identities stable', () => {
  const first = canvas({
    shadows: true,
    dpr: [1, 2],
    sceneWrapper: Inject,
    physics: true,
  })
  const second = canvas({
    shadows: false,
    dpr: 1,
    sceneWrapper: Inject,
    physics: true,
  })
  expect(first.type).toBe(second.type)
  expect(first.key).toBe(second.key)
  expect(first.props.renderer).toBe(second.props.renderer)
  const firstWrapper = element<GameWrapperProps>(settings(first).props.children)
  const secondWrapper = element<GameWrapperProps>(settings(second).props.children)
  expect(firstWrapper.type).toBe(secondWrapper.type)
  expect(firstWrapper.key).toBe(secondWrapper.key)
  expect(element(firstWrapper.props.children).type).toBe(element(secondWrapper.props.children).type)
})
test('renderer customization forwards the factory rather than constructing during render', () => {
  let calls = 0
  const renderer: GameRenderer = options => {
    calls++
    return new WebgpuRenderer({
      ...options,
      antialias: true,
    })
  }
  expect(canvas({renderer}).props.renderer).toBe(renderer as ComponentProps<typeof Canvas>['renderer'])
  expect(calls).toBe(0)
})
test('default renderer is opaque native WebGPU with stable non-multisampled targets', () => {
  const factory = canvas().props.renderer as GameRenderer
  const target = {
    width: 1,
    height: 1,
  } as HTMLCanvasElement
  const renderer = factory({canvas: target}) as WebgpuRenderer
  expect(renderer).toBeInstanceOf(WebgpuRenderer)
  expect(renderer.domElement).toBe(target)
  expect(renderer.backend.isWebGPUBackend).toBe(true)
  expect(renderer.alpha).toBe(false)
  expect(renderer.samples).toBe(0)
})
function RequiresToken(_props: {
  children: ReactNode
  token: string
}) {
  return null
}
test('public types preserve action names and wrapper props', () => {
  const controls: Controls<'jump'> = {jump: 'Space'}
  const props: GameProps<'jump'> = {
    controls,
    sceneWrapper: [Inject],
    physics: {paused: true},
  }
  expect(props.controls).toBe(controls)
  // @ts-expect-error TS2353 Unknown action names are rejected.
  const invalidControls: Controls<'jump'> = {fly: 'KeyF'}
  // @ts-expect-error TS2322 Wrappers must not require additional props.
  const invalidWrapper: GameWrappers = RequiresToken
  expect([invalidControls, invalidWrapper]).toHaveLength(2)
})
test('native renderer propagates adapter failure without trying a fallback context', async () => {
  let fallbackCalls = 0
  let contextCalls = 0
  const target = {
    width: 1,
    height: 1,
    getContext: () => {
      contextCalls++
      throw new Error('Unexpected context request.')
    },
  } as unknown as HTMLCanvasElement
  // Exercise runtime behavior even when an untyped caller supplies excluded options.
  const options = {
    canvas: target,
    forceWebGL: true,
    getFallback: () => {
      fallbackCalls++
      throw new Error('Unexpected fallback.')
    },
  }
  const renderer = new WebgpuRenderer(options)
  const failure = new Error('WebGPU adapter unavailable.')
  renderer.backend.init = () => {
    throw failure
  }
  expect(renderer.backend.isWebGPUBackend).toBe(true)
  expect(renderer.isWebGPURenderer).toBe(true)
  await expect(renderer.init()).rejects.toBe(failure)
  expect(fallbackCalls).toBe(0)
  expect(contextCalls).toBe(0)
})
