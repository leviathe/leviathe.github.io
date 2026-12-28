import * as THREE from 'three'

export const C = {
  orange: 0xff5833, white: 0xf7f8f7, grey: 0xc3c7c4, dark: 0x3a3d3b, black: 0x111111,
}

const materials = new Map<number, THREE.MeshLambertMaterial>()
export function mat(color: number) {
  let m = materials.get(color)
  if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })))
  return m
}
const ink = new THREE.LineBasicMaterial({ color: 0x000000 })

type At = [x: number, y: number, z: number]

/** A flat-shaded solid with its edges inked, like a line drawing. */
export function solid(geometry: THREE.BufferGeometry, color: number, at: At = [0, 0, 0], edges = true) {
  const mesh = new THREE.Mesh(geometry, mat(color))
  mesh.position.set(...at)
  mesh.castShadow = mesh.receiveShadow = true
  if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), ink))
  return mesh
}
export const box = (w: number, h: number, d: number, color: number, at?: At) =>
  solid(new THREE.BoxGeometry(w, h, d), color, at)
export const cylinder = (top: number, bottom: number, h: number, color: number, at?: At, sides = 16) =>
  solid(new THREE.CylinderGeometry(top, bottom, h, sides), color, at)
export const ball = (r: number, color: number, at?: At) =>
  solid(new THREE.SphereGeometry(r, 16, 10), color, at, false)

export function group(at: At, ...children: THREE.Object3D[]) {
  const g = new THREE.Group()
  g.position.set(...at)
  if (children.length) g.add(...children)
  return g
}

export function freeGeometry(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose()
  })
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Moves a value towards a goal without overshooting. */
export const toward = (v: number, goal: number, step: number) => v + clamp(goal - v, -step, step)
