import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLOW_LAYER, freeGeometry, toward } from './parts.ts'
import { Lidar } from './lidar.ts'
import { Terminal } from './terminal.ts'
import type { Input, Metric, SceneId, Sim } from './types.ts'
import { makeArm } from './arm.ts'
import { makeSub } from './sub.ts'
import { makeRover } from './rover.ts'
import { makeHome } from './home.ts'

const makers: Record<SceneId, () => Sim> = { arm: makeArm, sub: makeSub, rover: makeRover, home: makeHome }
const STEP = 1 / 60
/** The sun by day, the moon in the dark theme. */
const DAY = { color: new THREE.Color(0xfff6ea), sun: 2.1, studio: 0.42 }
const NIGHT = { color: new THREE.Color(0x8fa9ff), sun: 0.75, studio: 0.1 }

export type View = 'model' | 'ascii' | 'lidar'
export interface Controls { auto: boolean; paused: boolean; view: View; input: Input }

/** Runs one scene at a time in the given canvas. Reads `controls` every frame. */
export class Engine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera()
  private terminal: Terminal
  private drawn: View = 'model'
  private sun = new THREE.DirectionalLight()
  /** From 0 in daylight to 1 at night. */
  private night = 0
  private lidar = new Lidar()
  private sim: Sim | null = null
  private observers: { disconnect(): void }[] = []
  private frame = 0
  private last = 0
  private lag = 0
  private lastMetrics = 0
  private lastVision = 0
  private canvas: HTMLCanvasElement
  private controls: Controls
  private onMetrics: (m: Metric[]) => void

  constructor(canvas: HTMLCanvasElement, text: HTMLCanvasElement, controls: Controls, onMetrics: (m: Metric[]) => void) {
    this.canvas = canvas
    this.terminal = new Terminal(text)
    this.controls = controls
    this.onMetrics = onMetrics
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.VSMShadowMap
    // A soft studio around the model, so the clay never falls into flat shade.
    const studio = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = studio.fromScene(new RoomEnvironment(), 0.04).texture
    studio.dispose()
    this.camera.layers.enable(GLOW_LAYER)
    const { sun } = this
    sun.position.set(3, 14, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.normalBias = 0.04
    sun.shadow.bias = -0.0005
    sun.shadow.radius = 7
    sun.shadow.blurSamples = 16
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 35 })
    this.scene.add(sun)

    // The text grid depends on the font, which may arrive later.
    document.fonts.load('10px "Departure Mono"').then(() => this.resize(), () => {})

    const size = new ResizeObserver(() => this.resize())
    size.observe(canvas.parentElement!)
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.frame)
      if (entry.isIntersecting) this.frame = requestAnimationFrame(this.tick)
    })
    seen.observe(canvas)
    const theme = new MutationObserver(() => this.matchPage())
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    this.observers = [size, seen, theme]
    this.night = this.isDark() ? 1 : 0
    this.matchPage()
  }

  private isDark() { return document.documentElement.dataset.theme === 'dark' }

  /** The model stands on the page itself, so it shares its background. */
  private matchPage() {
    this.scene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor)
  }

  private light() {
    const { sun, night } = this
    sun.color.lerpColors(DAY.color, NIGHT.color, night)
    sun.intensity = THREE.MathUtils.lerp(DAY.sun, NIGHT.sun, night)
    this.scene.environmentIntensity = THREE.MathUtils.lerp(DAY.studio, NIGHT.studio, night)
    for (const lamp of this.sim?.lamps ?? []) {
      lamp.userData.power ??= lamp.intensity
      lamp.intensity = lamp.userData.power * night
      lamp.visible = night > 0
    }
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
    this.light()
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
    this.terminal.resize(w, h)
    this.draw(true)
  }

  private draw(force = false) {
    const { view } = this.controls
    if (!this.sim) return
    if (view === 'lidar') {
      if (this.drawn !== view) this.lidar.wake()
      this.lidar.render(this.renderer, this.scene, this.camera, this.sim)
    } else if (view === 'model') this.renderer.render(this.scene, this.camera)
    else {
      // Text needs fewer frames, and looks more like a terminal for it.
      const now = performance.now()
      if (!force && this.drawn === view && now - this.lastVision < 60) return
      this.lastVision = now
      this.terminal.render(this.renderer, this.scene, this.camera, this.sim)
    }
    this.drawn = view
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
        this.lidar.time += STEP
        controls.input.act = false
      }
    }
    const goal = this.isDark() ? 1 : 0
    if (this.night !== goal) {
      this.night = toward(this.night, goal, elapsed * 2)
      this.light()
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
    this.terminal.dispose()
    this.scene.environment?.dispose()
    this.lidar.dispose()
    this.renderer.dispose()
  }
}
