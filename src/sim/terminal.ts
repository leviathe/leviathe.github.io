import * as THREE from 'three'
import { eachMesh, type Kind } from './parts.ts'
import type { Sim } from './types.ts'

const KINDS: Kind[] = ['ground', 'robot', 'target', 'done', 'structure', 'helper', 'life', 'rock']
/** Orange for the robot, cyan for what it has to deal with. Everything else shares one tone. */
const PLAIN = '#d3d9d5'
const COLORS: Record<Kind, string> = {
  ground: '#59625e', robot: '#ff5833', target: '#35dbe6',
  done: PLAIN, structure: PLAIN, helper: PLAIN, life: PLAIN, rock: PLAIN,
}
/** The ground stays faint, so that whatever stands on it stands out. */
const RAMPS = { ground: '..::--', other: ':=+*#%@' }
const FONT = '"Departure Mono", monospace'

/** Draws the scene as text. Characters give the light, colours pick out the robot and its targets. */
export class Terminal {
  private target = new THREE.WebGLRenderTarget(1, 1)
  private pixels = new Uint8Array(4)
  private materials = new Map<string, THREE.ShaderMaterial>()
  private canvas: HTMLCanvasElement
  private context: CanvasRenderingContext2D
  private columns = 1
  private rows = 1

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.context = canvas.getContext('2d')!
  }

  resize(width: number, height: number) {
    const ratio = Math.min(devicePixelRatio, 2)
    const { canvas, context } = this
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    this.columns = Math.round(Math.min(136, Math.max(84, width / 6.4)))
    context.font = `100px ${FONT}`
    const size = (canvas.width / this.columns / context.measureText('0').width) * 100
    this.rows = Math.max(1, Math.round(canvas.height / size))
    context.font = `${size}px ${FONT}`
    context.textBaseline = 'top'
    this.target.setSize(this.columns, this.rows)
    this.pixels = new Uint8Array(this.columns * this.rows * 4)
  }

  /** Writes light to red and the kind of thing to green. */
  private material(kind: Kind, color: THREE.Color) {
    const key = kind + color.getHexString()
    let m = this.materials.get(key)
    if (!m) {
      m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          kind: { value: (KINDS.indexOf(kind) + 1) / 255 },
          tone: { value: Math.sqrt(0.3 * color.r + 0.59 * color.g + 0.11 * color.b) },
        },
        vertexShader: `
          varying vec3 n;
          void main() {
            n = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float kind;
          uniform float tone;
          varying vec3 n;
          void main() {
            float light = max(0.0, dot(normalize(n), vec3(0.22, 0.86, 0.46)));
            gl_FragColor = vec4(clamp(0.62 * light + 0.38 * tone, 0.0, 0.99), kind, 0.0, 1.0);
          }`,
      })
      this.materials.set(key, m)
    }
    return m
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, sim: Sim) {
    const { background } = scene
    const layers = camera.layers.mask
    const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []
    eachMesh(sim.root, (mesh, kind) => {
      swapped.push([mesh, mesh.material])
      mesh.material = this.material(kind, (mesh.material as THREE.MeshStandardMaterial).color)
    })
    scene.background = null
    camera.layers.set(0)
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(this.target, 0, 0, this.columns, this.rows, this.pixels)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = true
    camera.layers.mask = layers
    scene.background = background
    for (const [mesh, material] of swapped) mesh.material = material
    this.print()
  }

  private print() {
    const { context, canvas, columns, rows, pixels } = this
    const step = canvas.height / rows
    context.fillStyle = '#000'
    context.fillRect(0, 0, canvas.width, canvas.height)
    KINDS.forEach((kind, k) => {
      const ramp = kind === 'ground' ? RAMPS.ground : RAMPS.other
      context.fillStyle = COLORS[kind]
      for (let row = 0; row < rows; row++) {
        let line = ''
        for (let col = 0; col < columns; col++) {
          const i = ((rows - 1 - row) * columns + col) * 4
          if (pixels[i + 1] !== k + 1) continue
          line = line.padEnd(col) + ramp[Math.floor((pixels[i] / 256) * ramp.length)]
        }
        if (line) context.fillText(line, 0, row * step)
      }
    })
  }

  dispose() {
    this.target.dispose()
    this.materials.forEach((m) => m.dispose())
  }
}
