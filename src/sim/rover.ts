import * as THREE from 'three'
import { C, ball, box, cylinder, group, mat, solid } from './parts.ts'
import { Mover, type Circle } from './mover.ts'
import type { Sim } from './types.ts'

const ROCKS = [[-4.2, -3.4], [0.4, -3.9], [4.3, -2.6], [3.7, 2.4], [-0.2, 3.8], [-4.4, 2.2]]
const BOULDERS: Circle[] = [[-1.6, -0.6, 1.5], [2, -0.9, 1.25]]
const REACH = 1.75
const DRILL = 1.8

/** Ground height. Low enough for the rover, bumpy enough to tilt it. */
const ground = (x: number, z: number) =>
  0.16 * Math.sin(x * 0.9 + 1) * Math.cos(z * 0.8) + 0.1 * Math.sin(x * 0.5 - z * 1.1)

export function makeRover(): Sim {
  const root = group([0, 0, 0])
  const land = new THREE.PlaneGeometry(13, 12, 26, 24).rotateX(-Math.PI / 2)
  const points = land.attributes.position
  for (let i = 0; i < points.count; i++) points.setY(i, ground(points.getX(i), points.getZ(i)))
  land.computeVertexNormals()
  root.add(solid(land, 0xe8623f, [0, 0, 0], false), box(13, 0.6, 12, 0xa8391c, [0, -0.62, 0]))
  for (const [x, z, r] of BOULDERS) {
    const b = solid(new THREE.IcosahedronGeometry(r - 0.6), 0xa8391c, [x, ground(x, z) + r * 0.2, z])
    b.rotation.set(x, z, 0)
    root.add(b)
  }
  for (const [x, z, r] of [[5, 4.6, 0.9], [-5, -0.8, 0.7]]) {
    const crater = solid(new THREE.TorusGeometry(r, 0.13, 5, 18), 0xc94a28, [x, ground(x, z), z], false)
    crater.rotation.x = Math.PI / 2
    root.add(crater)
  }
  const rocks = ROCKS.map(([x, z], i) => {
    const mesh = solid(new THREE.DodecahedronGeometry(0.34), C.dark, [x, ground(x, z) + 0.2, z])
    mesh.rotation.set(i, i * 2, 0)
    root.add(mesh)
    return { x, z, mesh, done: false }
  })

  const wheels: THREE.Object3D[] = []
  const rover = group([0, 0, 0],
    box(1.5, 0.35, 0.95, C.white, [0, 0.72, 0]),
    box(1.1, 0.06, 1.5, C.black, [-0.35, 0.95, 0]),
    box(1.7, 0.1, 0.1, C.dark, [0, 0.45, 0.62]), box(1.7, 0.1, 0.1, C.dark, [0, 0.45, -0.62]),
    cylinder(0.06, 0.06, 0.9, C.dark, [0.5, 1.35, -0.25], 8))
  const head = group([0.5, 1.88, -0.25], box(0.3, 0.26, 0.6, C.white), ball(0.09, C.black, [0.16, 0, 0.15]), ball(0.09, C.black, [0.16, 0, -0.15]))
  const drill = group([0.75, 0.75, 0.25], box(0.8, 0.1, 0.1, C.orange, [0.4, 0, 0]), solid(new THREE.ConeGeometry(0.1, 0.42, 8).rotateX(Math.PI), C.dark, [0.8, -0.2, 0]))
  rover.add(head, drill)
  for (const x of [-0.75, 0, 0.75]) for (const z of [-0.72, 0.72]) {
    const tyre = cylinder(0.28, 0.28, 0.2, C.black)
    tyre.rotation.x = Math.PI / 2
    const wheel = group([x, 0.28, z], tyre, box(0.4, 0.07, 0.24, C.grey))
    wheels.push(wheel)
    rover.add(wheel)
  }
  root.add(rover)

  const mover = new Mover({ limitX: 5.4, limitZ: 5, speed: 1.6, turn: 1.4, obstacles: [...BOULDERS, ...ROCKS.map(([x, z]): Circle => [x, z, 1.25])] })
  mover.z = 1.2
  let time = 0
  let drilling = 0
  let rock: (typeof rocks)[number] | null = null
  let rest = 0
  let slope = 0

  return {
    root, background: 0xf4b59f, center: [0, 0, 0], view: [18.3, 11.8],
    update(dt, input, auto) {
      time += dt
      let { turn, drive, act } = input
      const nearest = rocks.filter((r) => !r.done).sort((a, b) => mover.away(a.x, a.z) - mover.away(b.x, b.z))[0]
      if (auto) {
        turn = drive = 0
        act = false
        if (nearest) {
          ;({ turn, drive } = mover.steer(nearest.x, nearest.z))
          act = mover.away(nearest.x, nearest.z) < REACH - 0.35 && Math.abs(turn) < 0.4
        }
      }
      if (act && drilling <= 0 && nearest && mover.away(nearest.x, nearest.z) < REACH) { rock = nearest; drilling = DRILL }
      if (drilling > 0) {
        turn = drive = 0
        drilling -= dt
        if (drilling <= 0 && rock) {
          rock.done = true
          rock.mesh.traverse((m) => { if (m instanceof THREE.Mesh) m.material = mat(C.white) })
          rock = null
        }
      }
      mover.step(dt, turn, drive)
      if (rocks.every((r) => r.done) && (rest += dt) > 3) {
        rest = 0
        for (const r of rocks) { r.done = false; r.mesh.material = mat(C.dark) }
      }
      const { x, z, heading } = mover
      const [fx, fz] = [Math.cos(heading), -Math.sin(heading)]
      const pitch = Math.atan2(ground(x + fx * 0.7, z + fz * 0.7) - ground(x - fx * 0.7, z - fz * 0.7), 1.4)
      const roll = Math.atan2(ground(x - fz * 0.7, z + fx * 0.7) - ground(x + fz * 0.7, z - fx * 0.7), 1.4)
      slope = Math.hypot(pitch, roll)
      rover.position.set(x, ground(x, z) + 0.04, z)
      rover.rotation.set(-roll, heading, pitch, 'YZX')
      wheels.forEach((w, i) => { w.rotation.z -= ((mover.speed + (i % 2 ? -1 : 1) * turn * 0.6) * dt) / 0.28 })
      head.rotation.y = Math.sin(time * 0.7) * 0.7
      drill.rotation.z = drilling > 0 ? -0.35 + Math.sin(time * 40) * 0.03 : 0.5
    },
    metrics: (auto) => [
      { id: 'samples', value: rocks.filter((r) => r.done).length, of: rocks.length },
      { id: 'distance', value: mover.distance, unit: ' m' },
      { id: 'speed', value: Math.abs(mover.speed), unit: ' m/s' },
      { id: 'slope', value: (slope * 180) / Math.PI, unit: '°' },
      { id: 'status', value: drilling > 0 ? 'drilling' : auto ? 'driving' : 'manual' },
    ],
  }
}
