import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { eachMesh } from './parts.ts'
import type { Sim } from './types.ts'

const LAYER = 1
/** Points per square unit: sparser on the large grounds and walls. */
const DENSITY = { small: 420, large: 60, largeFrom: 25 }

/** What the robot remembers seeing, as a map of the floor. */
const MAP = 136
const MAP_SIZE = 17
/** Seconds for a memory to fade to about a third. */
const FADE = 2.4
/** Half the field of view: fully lit up to the first angle, dark after the second. */
const [SHARP, BLURRED] = [Math.cos(0.5), Math.cos(0.68)]
const RANGE = { near: 1.1, full: 8, max: 11 }

function area(geometry: THREE.BufferGeometry) {
  const { position } = geometry.attributes
  const index = geometry.index
  const count = index ? index.count : position.count
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const at = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(position, index ? index.getX(i) : i)
  let sum = 0
  for (let i = 0; i < count; i += 3) {
    at(a, i)
    sum += at(b, i + 1).sub(a).cross(at(c, i + 2).sub(a)).length() / 2
  }
  return sum
}

/**
 * Draws the scene as the robot scans it: points, coloured by height. They light up
 * where the robot looks, then fade until it looks there again.
 */
export class Lidar {
  time = 0
  private last = 0
  private sim: Sim | null = null
  private glow = new Float32Array(MAP * MAP)
  private bytes = new Uint8Array(MAP * MAP)
  private seen = new THREE.DataTexture(this.bytes, MAP, MAP, THREE.RedFormat)
  /** Invisible bodies that still hide the points behind them. */
  private body = new THREE.MeshBasicMaterial({ color: 0x000000 })
  private night = new THREE.Color(0x000000)
  private size = { value: 2 }
  private world = this.makePoints(false)
  private robot = this.makePoints(true)

  constructor() {
    this.seen.magFilter = this.seen.minFilter = THREE.LinearFilter
  }

  private makePoints(self: boolean) {
    return new THREE.ShaderMaterial({
      uniforms: { size: this.size, seen: { value: this.seen } },
      defines: self ? { SELF: '' } : {},
      vertexShader: `
        uniform float size;
        uniform sampler2D seen;
        varying float height;
        varying float glow;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          height = world.y;
          glow = texture2D(seen, world.xz / ${MAP_SIZE.toFixed(1)} + 0.5).r;
          gl_Position = projectionMatrix * viewMatrix * world;
          gl_Position.z -= 0.002;
          gl_PointSize = size * (0.6 + 0.4 * glow);
        }`,
      fragmentShader: `
        varying float height;
        varying float glow;
        void main() {
          #ifdef SELF
            gl_FragColor = vec4(1.0, 0.45, 0.3, 1.0);
          #else
            float h = clamp(height / 3.0, 0.0, 1.0) * 4.0;
            vec3 color = mix(vec3(0.2, 0.42, 1.0), vec3(0.0, 0.82, 1.0), clamp(h, 0.0, 1.0));
            color = mix(color, vec3(0.38, 1.0, 0.56), clamp(h - 1.0, 0.0, 1.0));
            color = mix(color, vec3(1.0, 0.88, 0.25), clamp(h - 2.0, 0.0, 1.0));
            color = mix(color, vec3(1.0, 0.35, 0.2), clamp(h - 3.0, 0.0, 1.0));
            // In sight: slightly whiter. Long unseen: hardly there.
            color = mix(color, vec3(1.0), 0.14 * smoothstep(0.85, 1.0, glow));
            gl_FragColor = vec4(color * (0.1 + 1.05 * glow), 1.0);
          #endif
        }`,
    })
  }

  /** Lights up the whole map, so the scene shows once before it fades. */
  wake() { this.glow.fill(0.8) }

  private look(sim: Sim) {
    const { x, z, yaw } = sim.gaze()
    const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)]
    const fade = Math.exp(-(this.time - this.last) / FADE)
    this.last = this.time
    for (let row = 0, i = 0; row < MAP; row++) {
      const dz = ((row + 0.5) / MAP - 0.5) * MAP_SIZE - z
      for (let col = 0; col < MAP; col++, i++) {
        const dx = ((col + 0.5) / MAP - 0.5) * MAP_SIZE - x
        const d = Math.hypot(dx, dz)
        let now = 1
        if (d > RANGE.near) {
          const facing = ((dx * fx + dz * fz) / d - BLURRED) / (SHARP - BLURRED)
          now = Math.min(1, facing, (RANGE.max - d) / (RANGE.max - RANGE.full))
        }
        const glow = Math.max(this.glow[i] * fade, now)
        this.glow[i] = glow
        this.bytes[i] = glow * 255
      }
    }
    this.seen.needsUpdate = true
  }

  private scan(root: THREE.Object3D) {
    const fresh: [THREE.Mesh, boolean][] = []
    eachMesh(root, (mesh, kind) => { if (!mesh.userData.scanned) fresh.push([mesh, kind === 'robot']) })
    for (const [mesh, self] of fresh) {
      mesh.userData.scanned = true
      const surface = area(mesh.geometry)
      const count = Math.max(24, Math.round(surface * (surface > DENSITY.largeFrom ? DENSITY.large : DENSITY.small)))
      const sampler = new MeshSurfaceSampler(mesh).build()
      const p = new THREE.Vector3()
      const positions = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        sampler.sample(p)
        p.toArray(positions, i * 3)
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      const points = new THREE.Points(geometry, self ? this.robot : this.world)
      points.layers.set(LAYER)
      mesh.add(points)
    }
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, sim: Sim) {
    if (sim !== this.sim) {
      this.sim = sim
      this.wake()
    }
    this.scan(sim.root)
    this.look(sim)
    this.size.value = 2.1 * renderer.getPixelRatio()
    const { background } = scene
    const layers = camera.layers.mask
    scene.background = this.night
    scene.overrideMaterial = this.body
    camera.layers.set(0)
    renderer.shadowMap.autoUpdate = false
    renderer.render(scene, camera)
    scene.overrideMaterial = null
    scene.background = null
    camera.layers.set(LAYER)
    renderer.autoClear = false
    renderer.render(scene, camera)
    renderer.autoClear = true
    renderer.shadowMap.autoUpdate = true
    camera.layers.mask = layers
    scene.background = background
  }

  dispose() {
    this.body.dispose()
    this.world.dispose()
    this.robot.dispose()
    this.seen.dispose()
  }
}
