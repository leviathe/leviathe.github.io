import * as THREE from 'three'
import { C, GLOW_LAYER, ball, box, clamp, cylinder, group, headlight, lamp, mat, solid, tag } from './parts.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Mover, type Circle } from './mover.ts'
import { makeWreck } from './wreck.ts'
import type { Sim } from './types.ts'

const SURFACE = 40
const CORALS = [[-4.4, -3.6], [-0.6, -4.3], [3.9, -3.4], [4.6, 0.8], [1.5, 0.7], [-4.5, 1.2], [-1.4, 4.2], [3.4, 4.3]]
const REACH = 2
const WRECK: Circle = [-1.9, -1.5, 1.9]
const WEEDS = [[-5.6, -1.4], [2.2, -2.2], [-2.6, 2.6], [5.4, 2.9], [0.9, 5.1]]
const SAND = 0x6f9298
const up = new THREE.Vector3(0, 1, 0)

function branch(length: number, depth: number, seed: number): THREE.Group {
  const g = group([0, 0, 0], cylinder(0.05 + depth * 0.025, 0.07 + depth * 0.035, length, C.white, [0, length / 2, 0], 12))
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

/** A strand of seaweed in three joints, so that it can sway. */
function strand(length: number, joints: THREE.Object3D[]): THREE.Group {
  let child: THREE.Group | null = null
  for (let i = 2; i >= 0; i--) {
    const joint = group([0, i ? length * 0.94 : 0, 0], box(0.17 - i * 0.035, length, 0.07, 0x5f9a72, [0, length / 2, 0]))
    if (child) joint.add(child)
    joints.push(joint)
    child = joint
  }
  return child!
}
function fishShape() {
  const body = new THREE.SphereGeometry(0.13, 14, 10).scale(0.55, 1.6, 1)
  const tail = new THREE.ConeGeometry(0.12, 0.2, 10).scale(0.4, 1, 1).translate(0, -0.25, 0)
  return mergeGeometries([body, tail])
}

export function makeSub(): Sim {
  const root = group([0, 0, 0], tag('ground', box(13, 0.5, 12, SAND, [0, -0.25, 0])), makeWreck(WRECK[0], WRECK[1], SAND))
  for (const [x, z, r] of [[-5.4, 3.4, 0.7], [5.4, -5, 0.8], [-5.7, 4.3, 0.4]]) {
    root.add(tag('rock', solid(new THREE.IcosahedronGeometry(r), 0x45666d, [x, r * 0.3, z])))
  }
  const corals = CORALS.map(([x, z], i) => {
    const mesh = tag('target', branch(0.5 + (i % 3) * 0.12, 2, i))
    mesh.position.set(x, 0, z)
    root.add(mesh)
    return { x, z, mesh, done: false }
  })

  const joints: THREE.Object3D[] = []
  WEEDS.forEach(([x, z], i) => {
    for (let k = 0; k < 3; k++) {
      const weed = strand(0.42 + ((i + k) % 3) * 0.1, joints)
      const holder = group([x + Math.cos(k * 2.1) * 0.24, 0, z + Math.sin(k * 2.1) * 0.24], weed)
      holder.rotation.y = 0.6 + k * 0.5
      root.add(tag('life', holder))
    }
  })

  // Submarine, nose towards +x
  const hull = solid(new THREE.CapsuleGeometry(0.55, 1.3, 10, 32), C.orange)
  hull.rotation.z = Math.PI / 2
  // The hub sinks into the tail, so the blades sit right against the hull.
  const hub = cylinder(0.15, 0.15, 0.24, C.black)
  hub.rotation.z = Math.PI / 2
  const propeller = group([-1.23, 0, 0], hub, box(0.06, 0.9, 0.16, C.black), box(0.06, 0.16, 0.9, C.black))
  const glass = ball(0.4, C.black, [0.95, 0.08, 0])
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 2.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  )
  beam.layers.set(GLOW_LAYER)
  beam.position.set(2.2, -0.75, 0)
  beam.rotation.z = Math.PI / 2 - 0.5
  const sub = tag('robot', group([0, 0, 0], hull, glass, propeller, beam,
    box(0.7, 0.45, 0.4, C.white, [-0.1, 0.65, 0]), cylinder(0.05, 0.05, 0.5, C.black, [0.05, 1.05, 0]),
    box(0.4, 0.08, 1.7, C.dark, [-0.85, 0, 0]), box(0.4, 0.9, 0.08, C.dark, [-0.95, 0.2, 0])))
  root.add(sub)

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.03, 6, 48),
    new THREE.MeshBasicMaterial({ color: C.orange, transparent: true }),
  )
  ring.rotation.x = Math.PI / 2
  ring.layers.set(GLOW_LAYER)
  root.add(ring)

  // A school: every fish keeps its place around a moving centre, unless the submarine comes close.
  const fish = Array.from({ length: 14 }, (_, i) => {
    const mesh = tag('helper', solid(fishShape(), i % 4 ? C.white : C.orange))
    const a = i * 2.4
    const r = 0.32 * Math.sqrt(i)
    root.add(mesh)
    const place = new THREE.Vector3(Math.cos(a) * r, ((i % 5) - 2) * 0.2, Math.sin(a) * r)
    return { mesh, place, speed: new THREE.Vector3(1, 0, 0) }
  })
  const centre = new THREE.Vector3()
  const pull = new THREE.Vector3()
  function swim(dt: number) {
    centre.set(Math.cos(time * 0.24) * 3.9, 2.5 + Math.sin(time * 0.5) * 0.4, Math.sin(time * 0.24) * 3.6)
    for (const f of fish) {
      const p = f.mesh.position
      if (p.y === 0) p.copy(centre).add(f.place)
      pull.copy(centre).add(f.place).sub(p).multiplyScalar(2.2).addScaledVector(f.speed, -1.1)
      f.speed.addScaledVector(pull, dt)
      pull.copy(p).sub(sub.position)
      const d = pull.length()
      if (d < 2.3) f.speed.addScaledVector(pull, (dt * 16 * (2.3 - d)) / Math.max(d, 0.2))
      f.speed.clampLength(0.15, 3.4)
      p.addScaledVector(f.speed, dt)
      p.y = clamp(p.y, 0.5, 4.5)
      f.mesh.quaternion.setFromUnitVectors(up, pull.copy(f.speed).normalize())
    }
  }
  const bubbles = Array.from({ length: 10 }, () => {
    const b = tag('done', ball(0.07, C.white))
    root.add(b)
    return b
  })

  const mover = new Mover({ limitX: 5.4, limitZ: 5, speed: 2, turn: 1.5, obstacles: [WRECK] })
  mover.x = 1
  mover.z = 3
  let y = 2.6
  let climb = 0
  let time = 0
  let ping = 9
  let rest = 0

  const front = headlight([1.3, 0, 0], 60, 2.4)
  sub.add(front, front.target)
  const lamps = [front, lamp([0, 0.6, 1.4], 5, 4), lamp([WRECK[0], 3.4, WRECK[1] + 1.4], 12, 7, 0x4fd8e8), lamp([4, 3, 1.5], 9, 7, 0x4fd8e8)]
  sub.add(lamps[1])
  root.add(lamps[2], lamps[3])

  return {
    root, lamps, center: [0, 0.6, 0], view: [18.3, 12.2],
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
      climb += (lift * 1.2 - climb) * Math.min(1, dt * 3)
      y = clamp(y + climb * dt, 1.1, 4.2)
      if (act && ping > 1) {
        ping = 0
        ring.position.set(mover.x, 0.15, mover.z)
        for (const c of corals) if (mover.away(c.x, c.z) < REACH) { c.done = true; paint(tag('done', c.mesh), C.orange) }
      }
      ping += dt
      ring.visible = ping < 1
      ring.scale.setScalar(0.2 + ping * REACH)
      ring.material.opacity = Math.max(0, 1 - ping)
      if (corals.every((c) => c.done) && (rest += dt) > 3) {
        rest = 0
        for (const c of corals) { c.done = false; paint(tag('target', c.mesh), C.white) }
      }
      sub.position.set(mover.x, y + Math.sin(time * 1.6) * 0.06, mover.z)
      // Leans into turns and points its nose where it is going.
      sub.rotation.set(-mover.spin * 0.14, mover.heading, climb * 0.2, 'YXZ')
      propeller.rotation.x += dt * (2 + mover.speed * 9)
      swim(dt)
      joints.forEach((j, i) => { j.rotation.z = Math.sin(time * 1.3 + i * 0.45) * 0.17 })
      bubbles.forEach((b, i) => {
        const age = (time * 0.7 + i / 10) % 1
        if (age < dt * 0.8 || b.position.y === 0) {
          b.position.set(mover.x - Math.cos(mover.heading) * 1.4, y, mover.z + Math.sin(mover.heading) * 1.4)
        }
        b.position.y += dt * 1.6
        b.scale.setScalar(1 - age * 0.6)
      })
    },
    gaze: () => ({ x: mover.x, z: mover.z, yaw: mover.heading }),
    metrics: (auto) => [
      { id: 'corals', value: corals.filter((c) => c.done).length, of: corals.length },
      { id: 'depth', value: SURFACE - y, unit: ' m' },
      { id: 'heading', value: mover.bearing, unit: '°' },
      { id: 'speed', value: Math.abs(mover.speed), unit: ' m/s' },
      { id: 'status', value: !auto ? 'manual' : ping < 1.3 ? 'scanning' : 'cruising' },
    ],
  }
}
