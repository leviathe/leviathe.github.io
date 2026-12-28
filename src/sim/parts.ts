import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const C = {
  orange: 0xff5833, white: 0xf7f8f7, grey: 0xc3c7c4, dark: 0x474b48, black: 0x222423,
}

/** Lights and glows. Sensors do not see them. */
export const GLOW_LAYER = 2

const materials = new Map<number, THREE.MeshStandardMaterial>()
/** Matte clay. */
export function mat(color: number) {
  let m = materials.get(color)
  if (!m) materials.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 })))
  return m
}

type At = [x: number, y: number, z: number]

export function solid(geometry: THREE.BufferGeometry, color: number, at: At = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, mat(color))
  mesh.position.set(...at)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
/** How far the edges are rounded, as if smoothed with a thumb. */
const soften = (...sizes: number[]) => Math.min(0.1, Math.min(...sizes) * 0.35)

export const box = (w: number, h: number, d: number, color: number, at?: At) =>
  solid(new RoundedBoxGeometry(w, h, d, 3, soften(w, h, d)), color, at)

export function cylinder(top: number, bottom: number, h: number, color: number, at?: At, sides = 32) {
  const r = soften(top * 2, bottom * 2, h)
  const outline = [new THREE.Vector2(0, -h / 2)]
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2)
    outline.push(new THREE.Vector2(bottom - r + Math.sin(a) * r, -h / 2 + r - Math.cos(a) * r))
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2)
    outline.push(new THREE.Vector2(top - r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r))
  }
  outline.push(new THREE.Vector2(0, h / 2))
  return solid(new THREE.LatheGeometry(outline, sides), color, at)
}
export const ball = (r: number, color: number, at?: At) =>
  solid(new THREE.SphereGeometry(r, 24, 16), color, at)

export function group(at: At, ...children: THREE.Object3D[]) {
  const g = new THREE.Group()
  g.position.set(...at)
  if (children.length) g.add(...children)
  return g
}

export function freeGeometry(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose()
    if (o instanceof THREE.InstancedMesh) o.dispose()
  })
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Moves a value towards a goal without overshooting. */
export const toward = (v: number, goal: number, step: number) => v + clamp(goal - v, -step, step)
/** A warm lamp. Casts no shadow, to stay cheap. */
export function lamp(at: At, power: number, reach: number, color = 0xffc98a) {
  const light = new THREE.PointLight(color, power, reach)
  light.position.set(...at)
  return light
}
/** A headlight shining towards +x and slightly down. Goes inside whatever carries it. */
export function headlight(at: At, power: number, drop: number) {
  const light = new THREE.SpotLight(0xfff1d0, power, 11, 0.5, 0.6)
  light.position.set(...at)
  light.target.position.set(at[0] + 4, at[1] - drop, at[2])
  return light
}

/** Slow start, slow end, for v from 0 to 1. */
export const ease = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t) }
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** What a thing is to the robot. The terminal view picks its colours from this. */
export type Kind = 'ground' | 'robot' | 'target' | 'done' | 'structure' | 'helper' | 'life' | 'rock'
/** Marks an object and everything in it. */
export function tag<T extends THREE.Object3D>(kind: Kind, object: T) {
  object.userData.kind = kind
  return object
}
/** Visits the solid, visible meshes along with their kind. */
export function eachMesh(o: THREE.Object3D, visit: (mesh: THREE.Mesh, kind: Kind) => void, kind: Kind = 'structure') {
  if (!o.visible) return
  kind = o.userData.kind ?? kind
  if (o instanceof THREE.Mesh && o.layers.isEnabled(0)) visit(o, kind)
  for (const child of o.children) eachMesh(child, visit, kind)
}

/** A motor: a value that speeds up, cruises and brakes in time. */
export class Motor {
  value: number
  speed = 0
  private max: number
  private accel: number
  constructor(value: number, max: number, accel: number) { this.value = value; this.max = max; this.accel = accel }

  /** Goes to a position. */
  to(goal: number, dt: number) {
    const left = goal - this.value
    const want = Math.sign(left) * Math.min(this.max, Math.sqrt(1.6 * this.accel * Math.abs(left)))
    this.speed = toward(this.speed, want, this.accel * dt)
    const step = this.speed * dt
    if (Math.abs(left) < 0.004 || (step * left > 0 && Math.abs(step) >= Math.abs(left))) {
      this.value = goal
      this.speed = 0
    } else this.value += step
  }

  /** Runs at a share of full speed, between two stops. */
  run(share: number, dt: number, lo: number, hi: number) {
    this.speed = toward(this.speed, share * this.max * 0.6, this.accel * dt)
    this.value += this.speed * dt
    if (this.value < lo || this.value > hi) { this.value = clamp(this.value, lo, hi); this.speed = 0 }
  }
}
