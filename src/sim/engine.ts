import * as THREE from 'three'
import { freeGeometry } from './parts.ts'
import type { Input, Metric, SceneId, Sim } from './types.ts'
import { makeArm } from './arm.ts'
import { makeSub } from './sub.ts'
import { makeRover } from './rover.ts'
import { makeHome } from './home.ts'

const makers: Record<SceneId, () => Sim> = { arm: makeArm, sub: makeSub, rover: makeRover, home: makeHome }
const RAMP = ' .:-=+*#%@'
const COLUMNS = 104
const STEP = 1 / 60

export interface Controls { auto: boolean; paused: boolean; vision: boolean; input: Input }

/** Runs one scene at a time in the given canvas. Reads `controls` every frame. */
export class Engine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera()
  private small = new THREE.WebGLRenderTarget(1, 1)
  private pixels = new Uint8Array(4)
  private sim: Sim | null = null
  private observers: { disconnect(): void }[] = []
  private frame = 0
  private last = 0
  private lag = 0
  private lastMetrics = 0
  private lastVision = 0
  private canvas: HTMLCanvasElement
  private ascii: HTMLPreElement
  private controls: Controls
  private onMetrics: (m: Metric[]) => void

  constructor(canvas: HTMLCanvasElement, ascii: HTMLPreElement, controls: Controls, onMetrics: (m: Metric[]) => void) {
    this.canvas = canvas
    this.ascii = ascii
    this.controls = controls
    this.onMetrics = onMetrics
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    const sun = new THREE.DirectionalLight(0xffffff, 2.3)
    sun.position.set(3, 14, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.normalBias = 0.03
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 35 })
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb5b9b6, 1.9), sun)

    const size = new ResizeObserver(() => this.resize())
    size.observe(canvas.parentElement!)
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.frame)
      if (entry.isIntersecting) this.frame = requestAnimationFrame(this.tick)
    })
    seen.observe(canvas)
    this.observers = [size, seen]
  }

  load(id: SceneId) {
    if (this.sim) {
      this.scene.remove(this.sim.root)
      freeGeometry(this.sim.root)
    }
    this.sim = makers[id]()
    // Start mid-action rather than on an empty stage.
    for (let i = 0; i < 90; i++) this.sim.update(STEP, { turn: 0, drive: 0, lift: 0, act: false }, true)
    this.scene.add(this.sim.root)
    this.scene.background = new THREE.Color(this.sim.background)
    this.lastMetrics = 0
    this.resize()
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!
    if (!this.sim || !w || !h) return
    const { center: [x, y, z], view } = this.sim
    const height = Math.max(view[1], (view[0] * h) / w)
    const width = (height * w) / h
    Object.assign(this.camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2, near: 0.1, far: 80 })
    // Equal angles on all three axes: a true isometric view.
    this.camera.position.set(x + 20, y + 20, z + 20)
    this.camera.lookAt(x, y, z)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    const font = w / COLUMNS / 0.637
    const rows = Math.max(1, Math.floor(h / font))
    this.ascii.style.fontSize = `${font}px`
    this.small.setSize(COLUMNS, rows)
    this.pixels = new Uint8Array(COLUMNS * rows * 4)
    this.draw(true)
  }

  private draw(force = false) {
    if (!this.controls.vision) {
      this.renderer.render(this.scene, this.camera)
      return
    }
    const now = performance.now()
    if (!force && now - this.lastVision < 60) return
    this.lastVision = now
    const { width, height } = this.small
    const background = this.scene.background
    this.scene.background = null
    this.renderer.setRenderTarget(this.small)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.renderer.readRenderTargetPixels(this.small, 0, 0, width, height, this.pixels)
    this.renderer.setRenderTarget(null)
    this.scene.background = background
    let text = ''
    for (let row = height - 1; row >= 0; row--) {
      for (let col = 0; col < width; col++) {
        const i = (row * width + col) * 4
        const [r, g, b] = [this.pixels[i], this.pixels[i + 1], this.pixels[i + 2]]
        const light = ((0.3 * r + 0.55 * g + 0.15 * b) / 255) ** 0.6
        text += RAMP[Math.min(RAMP.length - 1, Math.floor(light * RAMP.length))]
      }
      text += '\n'
    }
    this.ascii.textContent = text
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const { sim, controls } = this
    if (!sim) return
    // Capped, so coming back to the tab does not jump ahead.
    const elapsed = Math.min((now - this.last) / 1000, 0.1)
    this.last = now
    if (!controls.paused) {
      this.lag += elapsed
      while (this.lag >= STEP) {
        this.lag -= STEP
        sim.update(STEP, controls.input, controls.auto)
        controls.input.act = false
      }
    }
    this.draw()
    if (now - this.lastMetrics > 200) {
      this.lastMetrics = now
      this.onMetrics(sim.metrics(controls.auto))
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.observers.forEach((o) => o.disconnect())
    if (this.sim) freeGeometry(this.sim.root)
    this.small.dispose()
    this.renderer.dispose()
  }
}
