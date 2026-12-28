import * as THREE from 'three'
import { C, ball, box, clamp, cylinder, group, mat, solid } from './parts.ts'
import { Mover } from './mover.ts'
import type { Sim } from './types.ts'

const SURFACE = 40
const CORALS = [[-4.4, -3.6], [-0.6, -4.3], [3.9, -3.4], [4.6, 0.8], [1.2, 0.2], [-3.4, 0.6], [-1.4, 4.2], [3.4, 4.3]]
const REACH = 2

function branch(length: number, depth: number, seed: number): THREE.Group {
  const g = group([0, 0, 0], cylinder(0.05 + depth * 0.025, 0.07 + depth * 0.035, length, C.white, [0, length / 2, 0], 6))
  if (depth > 0) for (let i = 0; i < 3; i++) {
    const child = branch(length * 0.72, depth - 1, seed + i * 3)
    child.position.y = length * 0.9
    child.rotation.set(0.55 + ((seed * 7 + i) % 3) * 0.12, (i * 2 * Math.PI) / 3 + seed, 0, 'YXZ')
    g.add(child)
  }
  return g
}
function paint(o: THREE.Object3D, color: number) {
  o.traverse((m) => { if (m instanceof THREE.Mesh) m.material = mat(color) })
}

export function makeSub(): Sim {
  const root = group([0, 0, 0], box(13, 0.5, 12, 0x6f9298, [0, -0.25, 0]))
  for (const [x, z, r] of [[-5.4, 3.4, 0.7], [5.4, -5, 0.8], [0.8, 2.6, 0.45], [-2.4, -2, 0.5]]) {
    root.add(solid(new THREE.IcosahedronGeometry(r), 0x45666d, [x, r * 0.3, z]))
  }
  const corals = CORALS.map(([x, z], i) => {
    const mesh = branch(0.5 + (i % 3) * 0.12, 2, i)
    mesh.position.set(x, 0, z)
    root.add(mesh)
    return { x, z, mesh, done: false }
  })

  // Submarine, nose towards +x
  const hull = solid(new THREE.CapsuleGeometry(0.55, 1.3, 6, 16), C.orange, [0, 0, 0], false)
  hull.rotation.z = Math.PI / 2
  const propeller = group([-1.35, 0, 0], box(0.06, 0.9, 0.16, C.black), box(0.06, 0.16, 0.9, C.black))
  const glass = ball(0.4, C.black, [0.95, 0.08, 0])
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 2.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  )
  beam.position.set(2.2, -0.75, 0)
  beam.rotation.z = Math.PI / 2 - 0.5
  const sub = group([0, 0, 0], hull, glass, propeller, beam,
    box(0.7, 0.45, 0.4, C.white, [-0.1, 0.65, 0]), cylinder(0.05, 0.05, 0.5, C.black, [0.05, 1.05, 0], 8),
    box(0.4, 0.08, 1.7, C.dark, [-0.85, 0, 0]), box(0.4, 0.9, 0.08, C.dark, [-0.95, 0.2, 0]))
  root.add(sub)

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.03, 6, 48),
    new THREE.MeshBasicMaterial({ color: C.orange, transparent: true }),
  )
  ring.rotation.x = Math.PI / 2
  root.add(ring)

  const fish = Array.from({ length: 9 }, (_, i) => {
    const f = solid(new THREE.ConeGeometry(0.11, 0.38, 5), i % 3 ? C.white : C.orange)
    root.add(f)
    return f
  })
  const bubbles = Array.from({ length: 10 }, () => {
    const b = ball(0.07, C.white)
    root.add(b)
    return b
  })

  const mover = new Mover({ limitX: 5.4, limitZ: 5, speed: 2, turn: 1.5 })
  let y = 2.6
  let time = 0
  let ping = 9
  let rest = 0

  return {
    root, background: 0x143a44, center: [0, 0.6, 0], view: [18.3, 12.2],
    update(dt, input, auto) {
      time += dt
      let { turn, drive, lift, act } = input
      if (auto) {
        const next = corals.filter((c) => !c.done).sort((a, b) => mover.away(a.x, a.z) - mover.away(b.x, b.z))[0]
        turn = drive = lift = 0
        act = false
        if (next && ping > 1.3) {
          ;({ turn, drive } = mover.steer(next.x, next.z))
          lift = clamp((2.1 + Math.sin(time * 0.6) * 0.3 - y) * 2, -1, 1)
          act = mover.away(next.x, next.z) < REACH - 0.5
        }
      }
      mover.step(dt, turn, drive)
      y = clamp(y + lift * dt * 1.2, 1.1, 4.2)
      if (act && ping > 1) {
        ping = 0
        ring.position.set(mover.x, 0.15, mover.z)
        for (const c of corals) if (mover.away(c.x, c.z) < REACH) { c.done = true; paint(c.mesh, C.orange) }
      }
      ping += dt
      ring.visible = ping < 1
      ring.scale.setScalar(0.2 + ping * REACH)
      ring.material.opacity = Math.max(0, 1 - ping)
      if (corals.every((c) => c.done) && (rest += dt) > 3) {
        rest = 0
        for (const c of corals) { c.done = false; paint(c.mesh, C.white) }
      }
      sub.position.set(mover.x, y + Math.sin(time * 1.6) * 0.06, mover.z)
      sub.rotation.set(turn * 0.12, mover.heading, lift * 0.18, 'YXZ')
      propeller.rotation.x += dt * (2 + mover.speed * 9)
      fish.forEach((f, i) => {
        const a = time * 0.35 + i * 0.35 + (i % 3) * 2
        const r = 3.4 + (i % 3) * 0.8
        f.position.set(Math.cos(a) * r, 1.4 + (i % 4) * 0.5 + Math.sin(time * 2 + i) * 0.1, Math.sin(a) * r)
        f.rotation.set(0, -a - Math.PI / 2, -Math.PI / 2, 'YXZ')
      })
      bubbles.forEach((b, i) => {
        const age = (time * 0.7 + i / 10) % 1
        if (age < dt * 0.8 || b.position.y === 0) {
          b.position.set(mover.x - Math.cos(mover.heading) * 1.4, y, mover.z + Math.sin(mover.heading) * 1.4)
        }
        b.position.y += dt * 1.6
        b.scale.setScalar(1 - age * 0.6)
      })
    },
    metrics: (auto) => [
      { id: 'corals', value: corals.filter((c) => c.done).length, of: corals.length },
      { id: 'depth', value: SURFACE - y, unit: ' m' },
      { id: 'heading', value: mover.bearing, unit: '°' },
      { id: 'speed', value: Math.abs(mover.speed), unit: ' m/s' },
      { id: 'status', value: !auto ? 'manual' : ping < 1.3 ? 'scanning' : 'cruising' },
    ],
  }
}
