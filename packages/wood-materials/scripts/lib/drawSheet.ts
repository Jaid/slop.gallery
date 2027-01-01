// Draws the sheet the page’s ?sheet names, in the page of renderSheets.ts, and marks its body once drawn.
import hsl from 'okhsl'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Color, DirectionalLight, Mesh, MeshStandardNodeMaterial, NeutralToneMapping, OrthographicCamera, PCFShadowMap, PlaneGeometry, PMREMGenerator, Scene, WebGPURenderer} from 'three/webgpu'

import WoodMaterial, {loadWood} from '../../src/main.ts'
import {sheets} from './samples.ts'

const parameters = new URLSearchParams(location.search)
const {columns, pitch: [pitchX, pitchY], samples, size: [width, height]} = sheets[parameters.get('sheet')!]
const rows = Math.ceil(samples.length / columns)
const renderer = new WebGPURenderer({antialias: true})
await Promise.all([renderer.init(), loadWood()])
renderer.toneMapping = NeutralToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)
const scene = new Scene
scene.background = new Color(hsl.integer(228, 2, 16))
const generator = new PMREMGenerator(renderer)
scene.environment = generator.fromScene(new RoomEnvironment, 0.04).texture
scene.environmentIntensity = 0.16
// Low from the upper left, so whatever is cut into the wood casts its relief.
const sun = new DirectionalLight(hsl.integer(75, 90, 96), 4)
sun.position.set(-3.4, 2.6, 2.2)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.radius = 3
Object.assign(sun.shadow.camera, {
  left: -4,
  right: 4,
  top: 3,
  bottom: -3,
  near: 0.1,
  far: 12,
})
scene.add(sun)
const table = new Mesh(new PlaneGeometry(20, 20), new MeshStandardNodeMaterial({
  color: hsl.integer(273, 6, 19),
  roughness: 0.95,
}))
table.position.z = -0.03
table.receiveShadow = true
scene.add(table)
const block = new RoundedBoxGeometry(width, height, 0.03, 3, 0.005)
// Boards count their courses from the world’s origin, so the rows stand half a pitch off it, each in the middle of a course as wide as a row.
const rowY = (row: number) => (Math.floor(rows / 2) - row - 0.5) * pitchY
const halfHeight = rows * pitchY * 0.515
const halfWidth = halfHeight * innerWidth / innerHeight
const middle = (rowY(0) + rowY(rows - 1) - pitchY + height) / 2
const camera = new OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.1, 20)
camera.position.set(0, middle, 5)
for (const [index, {brushed, label, note, options, roughness = 0.42, timber}] of samples.entries()) {
  const row = Math.floor(index / columns)
  const inRow = Math.min(columns, samples.length - row * columns)
  const x = (index % columns - (inRow - 1) / 2) * pitchX
  const y = rowY(row)
  const sample = new Mesh(block, new WoodMaterial({
    brushed,
    roughness,
    timber,
  }, options))
  sample.position.set(x, y, 0)
  sample.castShadow = true
  sample.receiveShadow = true
  scene.add(sample)
  const caption = document.createElement('p')
  const name = document.createElement('b')
  name.textContent = label
  caption.append(name, note ? ` ${note}` : '')
  caption.style.left = `${(x / halfWidth + 1) * 50}%`
  caption.style.top = `${(1 - (y - height / 2 - middle) / halfHeight) * innerHeight / 2}px`
  document.body.append(caption)
}
for (let frame = 0; frame < 4; frame++) {
  renderer.render(scene, camera)
  await new Promise(requestAnimationFrame)
}
document.body.dataset.drawn = ''
