import * as THREE from 'three'
import { C, GLOW_LAYER, ball, box, clamp, cylinder, ease, group, headlight, lamp, mat, solid, tag, toward } from './parts.ts'
import { Mover, type Circle } from './mover.ts'
import type { Sim } from './types.ts'

const ROCKS = [[0.7, -4.1], [4.3, -2.6], [4.2, 2.8], [-0.2, 4.2], [-4.5, 3.4], [-5.2, 0.4]]
const BOULDERS: Circle[] = [[-1.2, 0, 1.35], [2.1, -1.1, 1.25]]
const CRATERS = [[1.6, 1.9, 1.15], [-2.4, 2.5, 0.85], [4.9, 5, 1]]
const LANDER: Circle = [-4.5, -4.1, 1.8]
const DISH: Circle = [-1.7, -5, 0.9]
const RACK = { x: -3, z: -2 }
const REACH = 1.75
const DRILL = 1.8
const STORE = 1.1
/** How long a sample takes to fly on or off the rover. */
const FLIGHT = 0.8
const WHEEL = 0.28
const SIZE = { x: 13, z: 12 }
const RUST = 0xa8391c
const STRATA = [0xc94a28, 0xf0966a, RUST, 0xe07a4c, 0x7c2b18]
const MARKS = 320

/** Ground height. Low enough for the rover, bumpy enough to tilt it. */
function ground(x: number, z: number) {
  let y = 0.16 * Math.sin(x * 0.9 + 1) * Math.cos(z * 0.8) + 0.1 * Math.sin(x * 0.5 - z * 1.1)
  for (const [cx, cz, r] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r
    y += 0.13 * Math.exp(-(((d - 1) / 0.28) ** 2)) - 0.26 * Math.max(0, 1 - d * d)
  }
  return y
}

function makeLand() {
  const land = new THREE.PlaneGeometry(SIZE.x, SIZE.z, 78, 72).rotateX(-Math.PI / 2)
  const points = land.attributes.position
  const colors = new Float32Array(points.count * 3)
  const [low, high, c] = [new THREE.Color(0xc4492a), new THREE.Color(0xf58d60), new THREE.Color()]
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [points.getX(i), points.getZ(i)]
    const y = ground(x, z)
    points.setY(i, y)
    const dust = 0.16 * Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.4) + 0.1 * Math.sin(z * 2.9 - x)
    c.lerpColors(low, high, clamp(0.45 + y * 1.6 + dust, 0, 1)).toArray(colors, i * 3)
  }
  land.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  land.computeVertexNormals()
  const mesh = solid(land, RUST)
  mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
  return tag('ground', mesh)
}

/** The cut sides of the ground, in layers of rock. */
function makeStrata() {
  const [hx, hz] = [SIZE.x / 2, SIZE.z / 2]
  const corners = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz], [-hx, hz]]
  const edge = (layer: number, x: number, z: number) => (layer === 0 ? ground(x, z)
    : layer === STRATA.length ? -1.25
      : -0.08 - layer * 0.23 + 0.07 * Math.sin(x * 0.8 + z * 0.6 + layer * 2) + 0.03 * Math.sin((x - z) * 1.9 + layer))
  return STRATA.map((color, layer) => {
    const positions: number[] = []
    const index: number[] = []
    for (let side = 0; side < 4; side++) for (let i = 0; i <= 72; i++) {
      const x = corners[side][0] + ((corners[side + 1][0] - corners[side][0]) * i) / 72
      const z = corners[side][1] + ((corners[side + 1][1] - corners[side][1]) * i) / 72
      const n = positions.length / 3
      positions.push(x, edge(layer, x, z), z, x, edge(layer + 1, x, z), z)
      if (i < 72) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return tag('ground', solid(g, color))
  })
}

function makeLander() {
  const lander = group([LANDER[0], ground(LANDER[0], LANDER[1]), LANDER[1]],
    cylinder(0.3, 0.5, 0.4, C.dark, [0, 0.55, 0]),
    cylinder(0.95, 0.95, 0.5, C.orange, [0, 0.95, 0], 8),
    cylinder(0.62, 0.85, 0.75, C.white, [0, 1.55, 0]),
    cylinder(0.26, 0.4, 0.22, C.dark, [0, 2.02, 0]),
    ball(0.17, C.black, [0.5, 1.62, 0.5]))
  for (let i = 0; i < 4; i++) {
    const leg = box(0.12, 1.25, 0.12, C.white, [1.12, 0.6, 0])
    leg.rotation.z = 0.5
    const side = group([0, 0, 0], leg, cylinder(0.26, 0.3, 0.1, C.dark, [1.42, 0.06, 0]))
    side.rotation.y = Math.PI / 4 + (i * Math.PI) / 2
    lander.add(side)
  }
  return lander
}

export function makeRover(): Sim {
  const root = group([0, 0, 0], makeLand(), ...makeStrata(), makeLander())
  for (const [x, z, r] of BOULDERS) {
    const b = solid(new THREE.IcosahedronGeometry(r - 0.55), RUST, [x, ground(x, z) + r * 0.2, z])
    b.rotation.set(x, z, 0)
    root.add(tag('rock', b))
  }

  // Antenna, looking for Earth
  const bowl = solid(new THREE.SphereGeometry(0.75, 32, 12, 0, Math.PI * 2, 0, 0.95), C.white, [0, -0.68, 0])
  bowl.material = new THREE.MeshStandardMaterial({ color: C.white, roughness: 0.9, side: THREE.DoubleSide })
  bowl.rotation.x = Math.PI
  bowl.position.y = 0.72
  const tilt = group([0, 0, 0], bowl, cylinder(0.03, 0.03, 0.6, C.dark, [0, 0.3, 0], 12), ball(0.08, C.orange, [0, 0.62, 0]))
  tilt.rotation.z = -0.75
  const dish = group([DISH[0], ground(DISH[0], DISH[1]) + 1.25, DISH[1]], tilt)
  root.add(dish, cylinder(0.07, 0.16, 1.3, C.dark, [DISH[0], ground(DISH[0], DISH[1]) + 0.62, DISH[1]]))

  // Sample rack: one tube per rock
  const tubes = ROCKS.map((_, i) => tag('done', cylinder(0.1, 0.1, 0.5, C.orange, [-0.62 + i * 0.248, 0.62, 0])))
  root.add(tag('helper', group([RACK.x, ground(RACK.x, RACK.z), RACK.z],
    box(1.7, 0.5, 0.62, C.white, [0, 0.27, 0]), box(1.56, 0.04, 0.4, C.dark, [0, 0.52, 0]), ...tubes)))

  // Wheel tracks. Drawn for people only: too thin for the LiDAR.
  const tracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.17).rotateX(-Math.PI / 2), mat(0xc04c28), MARKS)
  tracks.count = 0
  tracks.frustumCulled = false
  tracks.receiveShadow = true
  tracks.layers.set(GLOW_LAYER)
  root.add(tracks)
  let marks = 0
  let marked = 0
  const stamp = new THREE.Object3D()
  function leaveTracks(x: number, z: number, heading: number, tiltX: number, tiltZ: number) {
    for (const side of [-0.72, 0.72]) {
      const [px, pz] = [x + Math.sin(heading) * side, z + Math.cos(heading) * side]
      stamp.position.set(px, ground(px, pz) + 0.025, pz)
      stamp.rotation.set(tiltX, heading, tiltZ, 'YZX')
      stamp.updateMatrix()
      tracks.setMatrixAt(marks++ % MARKS, stamp.matrix)
    }
    tracks.count = Math.min(marks, MARKS)
    tracks.instanceMatrix.needsUpdate = true
  }

  const rocks = ROCKS.map(([x, z], i) => {
    const mesh = tag('target', solid(new THREE.DodecahedronGeometry(0.34), C.dark, [x, ground(x, z) + 0.2, z]))
    mesh.rotation.set(i, i * 2, 0)
    root.add(mesh)
    return { x, z, mesh, done: false }
  })

  const wheels: THREE.Object3D[] = []
  const rover = tag('robot', group([0, 0, 0],
    box(1.5, 0.35, 0.95, C.white, [0, 0.72, 0]),
    box(1.1, 0.06, 1.5, C.black, [-0.35, 0.95, 0]),
    box(1.7, 0.1, 0.1, C.dark, [0, 0.45, 0.62]), box(1.7, 0.1, 0.1, C.dark, [0, 0.45, -0.62]),
    cylinder(0.06, 0.06, 0.9, C.dark, [0.5, 1.35, -0.25])))
  const head = group([0.5, 1.88, -0.25], box(0.3, 0.26, 0.6, C.white), ball(0.09, C.black, [0.16, 0, 0.15]), ball(0.09, C.black, [0.16, 0, -0.15]))
  const drill = group([0.75, 0.75, 0.25], box(0.8, 0.1, 0.1, C.orange, [0.4, 0, 0]), solid(new THREE.ConeGeometry(0.1, 0.42, 20).rotateX(Math.PI), C.dark, [0.8, -0.2, 0]))
  rover.add(head, drill)
  const sample = tag('done', cylinder(0.1, 0.1, 0.5, C.orange))
  root.add(sample)
  for (const x of [-0.75, 0, 0.75]) for (const z of [-0.72, 0.72]) {
    const tyre = cylinder(WHEEL, WHEEL, 0.2, C.black)
    tyre.rotation.x = Math.PI / 2
    // Inside a steering joint, so that it can turn both ways.
    const wheel = group([0, 0, 0], tyre, box(0.4, 0.07, 0.24, C.grey))
    wheels.push(wheel)
    rover.add(group([x, WHEEL, z], wheel))
  }
  root.add(rover)

  const mover = new Mover({ limitX: 5.4, limitZ: 5, speed: 1.6, turn: 1.4, obstacles: [...BOULDERS, LANDER, DISH, [RACK.x, RACK.z, 1.25], ...ROCKS.map(([x, z]): Circle => [x, z, 1.25])] })
  mover.x = -0.6
  mover.z = -2.4
  let time = 0
  let drilling = 0
  let storing = 0
  let carrying = false
  let stored = 0
  let rock: (typeof rocks)[number] | null = null
  let rest = 0
  let slope = 0
  let drillAngle = 0.5

  // The sample hops from the rock to the deck, then from the deck to the rack.
  const deck = new THREE.Vector3()
  const lying = new THREE.Quaternion()
  const upright = new THREE.Quaternion()
  const quarter = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
  const slot = new THREE.Vector3()
  function placeSample() {
    rover.updateMatrix()
    deck.set(-0.45, 1.1, 0).applyMatrix4(rover.matrix)
    lying.copy(rover.quaternion).multiply(quarter)
    /** 1 on the deck, 0 at the other end. */
    let on = 1
    if (rock) { on = 1 - drilling / FLIGHT; slot.copy(rock.mesh.position).setY(rock.mesh.position.y + 0.2) }
    else if (storing > 0) { on = 1 - (STORE - storing) / FLIGHT; slot.set(RACK.x - 0.62 + stored * 0.248, ground(RACK.x, RACK.z) + 0.62, RACK.z) }
    sample.visible = carrying || (!!rock && on > 0)
    const t = ease(on)
    sample.position.lerpVectors(slot, deck, t)
    sample.position.y += Math.sin(t * Math.PI) * 0.7
    sample.quaternion.slerpQuaternions(upright, lying, t)
  }

  const front = headlight([0.3, 0, 0], 70, 1.7)
  head.add(front, front.target)
  const lamps = [front, lamp([RACK.x + 0.4, 2.4, RACK.z + 0.3], 13, 6), lamp([DISH[0] + 0.5, 2.6, DISH[1] + 0.9], 5, 4, 0xff8a5c)]
  root.add(lamps[1], lamps[2])

  return {
    root, lamps, center: [0, -0.4, 0], view: [18.3, 12.1],
    update(dt, input, auto) {
      time += dt
      let { turn, drive, act } = input
      const nearest = rocks.filter((r) => !r.done).sort((a, b) => mover.away(a.x, a.z) - mover.away(b.x, b.z))[0]
      const goal = carrying ? RACK : nearest
      if (auto) {
        turn = drive = 0
        act = false
        if (goal) {
          ;({ turn, drive } = mover.steer(goal.x, goal.z))
          act = mover.away(goal.x, goal.z) < REACH - 0.3 && Math.abs(turn) < 0.2
        }
      }
      if (act && drilling <= 0 && storing <= 0 && goal && mover.away(goal.x, goal.z) < REACH) {
        if (carrying) storing = STORE
        else { rock = nearest; drilling = DRILL }
      }
      if (drilling > 0) {
        // Keeps the drill in line with the rock.
        turn = rock ? mover.steer(rock.x, rock.z).turn : 0
        drive = 0
        drilling -= dt
        if (drilling <= 0 && rock) {
          rock.done = true
          tag('done', rock.mesh).material = mat(C.white)
          rock = null
          carrying = true
        }
      } else if (storing > 0) {
        turn = drive = 0
        storing -= dt
        if (carrying && storing < STORE - FLIGHT) { carrying = false; stored++ }
      }
      mover.step(dt, turn, drive)
      if (stored === rocks.length && (rest += dt) > 3) {
        rest = stored = 0
        for (const r of rocks) { r.done = false; tag('target', r.mesh).material = mat(C.dark) }
      }
      tubes.forEach((tube, i) => { tube.visible = i < stored })
      dish.rotation.y = Math.sin(time * 0.25) * 0.9
      const { x, z, heading } = mover
      const [fx, fz] = [Math.cos(heading), -Math.sin(heading)]
      const pitch = Math.atan2(ground(x + fx * 0.7, z + fz * 0.7) - ground(x - fx * 0.7, z - fz * 0.7), 1.4)
      const roll = Math.atan2(ground(x - fz * 0.7, z + fx * 0.7) - ground(x + fz * 0.7, z - fx * 0.7), 1.4)
      slope = Math.hypot(pitch, roll)
      rover.position.set(x, ground(x, z) + 0.04, z)
      rover.rotation.set(-roll, heading, pitch, 'YZX')
      if (mover.distance - marked > 0.27) { marked = mover.distance; leaveTracks(x, z, heading, -roll, pitch) }
      const steer = clamp(Math.atan2(mover.spin * 0.75, Math.abs(mover.speed) + Math.abs(mover.spin) * 0.4 + 0.15), -0.75, 0.75)
      wheels.forEach((w, i) => {
        const joint = w.parent!
        const side = i % 2 ? 0.72 : -0.72
        const ahead = [-0.75, 0, 0.75][i >> 1]
        // Outer wheels turn faster, corner wheels steer, and each one follows the ground.
        w.rotation.z -= ((mover.speed + mover.spin * side) * dt) / WHEEL
        joint.rotation.y = steer * Math.sign(ahead) * (mover.speed < -0.05 ? -1 : 1)
        const [wx, wz] = [x + fx * ahead - fz * side, z + fz * ahead + fx * side]
        const chassis = ground(x, z) + ahead * Math.tan(pitch) + side * Math.tan(roll)
        joint.position.y = WHEEL + clamp(ground(wx, wz) - chassis, -0.12, 0.16)
      })
      head.rotation.y = Math.sin(time * 0.7) * 0.8
      const depth = Math.sin(clamp(1 - drilling / DRILL, 0, 1) * Math.PI)
      drillAngle = toward(drillAngle, storing > 0 ? 0.15 : drilling > 0 ? -0.02 - depth * 0.24 : 0.5, dt * 2)
      drill.rotation.z = drillAngle + (drilling > FLIGHT ? Math.sin(time * 45) * 0.02 : 0)
      placeSample()
    },
    gaze: () => ({ x: mover.x, z: mover.z, yaw: mover.heading + head.rotation.y }),
    metrics: (auto) => [
      { id: 'samples', value: stored, of: rocks.length },
      { id: 'distance', value: mover.distance, unit: ' m' },
      { id: 'speed', value: Math.abs(mover.speed), unit: ' m/s' },
      { id: 'slope', value: (slope * 180) / Math.PI, unit: '°' },
      { id: 'status', value: drilling > 0 ? 'drilling' : storing > 0 ? 'storing' : !auto ? 'manual' : carrying ? 'returning' : 'driving' },
    ],
  }
}
