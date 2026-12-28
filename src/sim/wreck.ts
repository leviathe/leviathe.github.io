import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { C, ball, box, cylinder, group, solid, tag } from './parts.ts'

const WOOD = 0x8d6148
const LENGTH = 4.4

/** Half width of the hull. t goes from -1 at the stern to 1 at the bow. */
const beam = (t: number) => (t < 0 ? 0.92 - 0.26 * t * t : Math.max(0.03, 0.92 * (1 - t ** 2.3) ** 0.75))

/** A wooden hull with its deck set below the rail, swept from stern to bow. */
function hull() {
  const outline: [number, number][] = []
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI
    outline.push([Math.cos(a), 1.35 * (1 - Math.sin(a) ** 0.8)])
  }
  outline.push([-0.84, 1.35], [-0.8, 1.08], [0.8, 1.08], [0.84, 1.35])
  const rings = 26
  const n = outline.length
  const positions: number[] = []
  const index: number[] = []
  for (let r = 0; r <= rings; r++) {
    const t = (r / rings) * 2 - 1
    const rise = 0.38 * t * t + (t > 0 ? 0.25 * t ** 4 : 0)
    for (const [z, y] of outline) positions.push((t * LENGTH) / 2, y + rise, z * beam(t))
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)]
    index.push(a, b, a + n, b, b + n, a + n)
  }
  // Close the stern.
  positions.push(-LENGTH / 2, 1.1, 0)
  for (let i = 0; i < n; i++) index.push((rings + 1) * n, (i + 1) % n, i)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  return toCreasedNormals(g, 0.7)
}

/** An old boat lying on its side, half swallowed by the sand. */
export function makeWreck(x: number, z: number, sand: number) {
  const ship = group([0, -0.42, 0], solid(hull(), WOOD),
    box(0.95, 0.62, 0.9, C.white, [-1.2, 1.6, 0]), box(1.1, 0.09, 1.06, WOOD, [-1.2, 1.95, 0]),
    box(0.05, 0.24, 0.5, C.black, [-0.71, 1.68, 0]),
    box(0.62, 0.05, 0.62, C.black, [0.75, 1.12, 0]))
  const mast = group([0.05, 1.1, 0], cylinder(0.06, 0.09, 1.9, WOOD, [0, 0.95, 0]), box(0.08, 0.08, 1.3, WOOD, [0, 1.45, 0]))
  mast.rotation.z = -0.22
  ship.add(mast)
  const ring = solid(new THREE.TorusGeometry(0.17, 0.06, 10, 24), C.orange, [-1.2, 1.62, 0.48])
  ship.add(ring)
  // A hole in the side, and the ribs it lays bare
  const hole = ball(0.5, C.black, [0.45, 0.98, 0.76])
  hole.scale.set(1.2, 0.62, 0.4)
  ship.add(hole)
  for (const rib of [0.12, 0.45, 0.78]) {
    const r = box(0.08, 0.78, 0.07, WOOD, [rib, 0.98, 0.95])
    r.rotation.x = 0.12
    ship.add(r)
  }
  ship.rotation.set(0.2, 0, 0.13)
  const drift = (dx: number, dz: number, w: number, h: number, d: number) => {
    const mound = ball(1, sand, [dx, -0.05, dz])
    mound.scale.set(w, h, d)
    return tag('ground', mound)
  }
  const wreck = group([x, 0, z], ship, drift(-1.5, 0.35, 1.3, 0.42, 1.15), drift(1.5, -0.4, 0.9, 0.28, 0.9))
  wreck.rotation.y = 0.5
  return wreck
}
