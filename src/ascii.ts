// ASCII animations. Each one is a pure function of time that returns a frame
// of COLS x ROWS characters, so any screen on the page can play any of them.
import type { FigureName } from './data/content'

export const COLS = 44
export const ROWS = 18
export type Draw = (t: number) => string

type Grid = string[][]
const blank = (): Grid => Array.from({ length: ROWS }, () => Array<string>(COLS).fill(' '))
const print = (g: Grid) => g.map((row) => row.join('')).join('\n')

function put(g: Grid, x: number, y: number, text: string, seeThrough = true) {
  const row = g[Math.round(y)]
  if (!row) return
  ;[...text].forEach((c, i) => {
    const col = Math.round(x) + i
    if (col >= 0 && col < COLS && !(seeThrough && c === ' ')) row[col] = c
  })
}
const sprite = (g: Grid, x: number, y: number, lines: string[]) =>
  lines.forEach((line, i) => put(g, x, y + i, line))

/** Draws a labelled frame. It hides whatever is behind it. */
function box(g: Grid, x: number, y: number, w: number, h: number, label: string) {
  for (let i = 0; i < h; i++) put(g, x, y + i, ' '.repeat(w), false)
  const edge = `+${'-'.repeat(w - 2)}+`
  put(g, x, y, edge)
  put(g, x, y + h - 1, edge)
  for (let i = 1; i < h - 1; i++) {
    put(g, x, y + i, '|')
    put(g, x + w - 1, y + i, '|')
  }
  put(g, x, y - 1, label)
}

/** Goes 0 → 1 → 0 with period 2. */
const bounce = (v: number) => 1 - Math.abs((((v % 2) + 2) % 2) - 1)

/* ---- Projects ---- */

const destroyer = ['        |', '      __|_', ' ____|_o__|__/', ' \\  o o o o  /', '  \\_________/']
const fishing = ['   |\\', ' __|_\\_', ' \\____/']

function ships(t: number) {
  const g = blank()
  const x1 = ((t * 4) % (COLS + 26)) - 20
  const x2 = COLS + 4 - ((t * 2.6 + 26) % (COLS + 24))
  box(g, x1 - 1, 2, 18, 7, 'destroyer')
  sprite(g, x1 + 1, 3, destroyer)
  box(g, x2 - 1, 11, 12, 6, 'fishing boat?')
  sprite(g, x2 + 1, 12 + Math.round(Math.sin(t * 2) * 0.5), fishing)
  for (const [y, speed] of [[8, 3], [9, -4], [15, 5], [17, -3]]) {
    for (let x = 0; x < COLS; x++) {
      const wave = Math.sin(x * 0.55 + t * speed * 0.5 + y)
      if (g[y][x] === ' ' && wave > 0.1) g[y][x] = wave > 0.75 ? '~' : '-'
    }
  }
  return print(g)
}

function tracking(t: number) {
  const g = blank()
  const people = [
    { id: 1, y: 2, x: bounce(t * 0.16) },
    { id: 2, y: 6, x: bounce(t * 0.11 + 1.1) },
    { id: 3, y: 10, x: bounce(t * 0.2 + 0.55) },
  ]
  const speeds = [0.16, 0.11, 0.2]
  const offsets = [0, 1.1, 0.55]
  people.forEach((p, i) => {
    for (let k = 1; k < 9; k++) {
      put(g, bounce((t - k * 0.35) * speeds[i] + offsets[i]) * 34 + 4, p.y + 6, '.')
    }
  })
  people.forEach((p) => {
    const x = p.x * 34
    const legs = Math.floor(t * 5 + p.id) % 2 ? ' / \\' : '  |\\'
    box(g, x, p.y, 9, 7, `id ${p.id}`)
    sprite(g, x + 2, p.y + 1, ['  o', ' /|\\', '  |', legs])
  })
  return print(g)
}

const WALL = { left: 1, top: 4, cols: 7, rows: 4, width: 6 }
const PADDLE_Y = 16
const TICK = 1 / 30

/** Plays one whole game in advance, so the animation can stay a function of time. */
function playBreakout() {
  const path: [number, number][] = []
  const catches = [{ at: 0, x: 22 }]
  /** When each brick breaks. */
  const broken = Array<number>(WALL.cols * WALL.rows).fill(Infinity)
  let [x, y, vx, vy] = [22, PADDLE_Y - 1, 0, -11]
  let left = broken.length
  const aim = (goalX: number, rows: number) => { vx = Math.max(-20, Math.min(20, ((goalX - x) * 11) / rows)) }
  aim(16, 8)
  for (let n = 0; n < 9000; n++) {
    path.push([x, y])
    x += vx * TICK
    y += vy * TICK
    if (x < 1 || x > COLS - 2) { vx = -vx; x = Math.max(1, Math.min(COLS - 2, x)) }
    if (y < 2) { vy = -vy; y = 2 }
    const col = Math.floor((Math.round(x) - WALL.left) / WALL.width)
    const row = Math.round(y) - WALL.top
    const brick = row * WALL.cols + col
    if (row >= 0 && row < WALL.rows && broken[brick] === Infinity) {
      broken[brick] = n * TICK
      left--
      vy = -vy
    }
    if (y < PADDLE_Y - 1) continue
    y = PADDLE_Y - 1
    vy = -11
    catches.push({ at: n * TICK, x })
    if (left < 0) break
    if (left === 0) {
      // One empty rally that ends where the next game starts.
      left = -1
      aim(22, 2 * (PADDLE_Y - 3))
      continue
    }
    const targets = broken.flatMap((b, k) => (b === Infinity ? [k] : []))
    const k = targets[(catches.length * 5) % targets.length]
    aim(WALL.left + ((k % WALL.cols) + 0.5) * WALL.width, PADDLE_Y - 1 - WALL.top - Math.floor(k / WALL.cols))
  }
  return { path, catches, broken }
}
let game: ReturnType<typeof playBreakout> | undefined

function breakout(t: number) {
  game ??= playBreakout()
  const { path, catches, broken } = game
  const now = t % (path.length * TICK)
  const g = blank()
  put(g, 0, 0, `score ${String(broken.filter((b) => b <= now).length).padStart(2, '0')}`)
  put(g, 0, 1, '='.repeat(COLS))
  for (let y = 2; y < ROWS; y++) { put(g, 0, y, '|'); put(g, COLS - 1, y, '|') }
  broken.forEach((b, k) => {
    const row = Math.floor(k / WALL.cols)
    if (b > now) put(g, WALL.left + (k % WALL.cols) * WALL.width, WALL.top + row, `[${'#%=-'[row].repeat(4)}]`)
  })
  // The paddle slides to where the ball will land, and gets there just in time.
  const next = catches.findIndex((c) => c.at > now)
  const to = catches[next] ?? catches[catches.length - 1]
  const from = catches[next - 1] ?? to
  const slide = Math.min(1, Math.max(0, (now - from.at) / Math.max(0.01, to.at - from.at) - 0.15) / 0.8)
  const paddle = from.x + (to.x - from.x) * slide * slide * (3 - 2 * slide)
  put(g, Math.max(1, Math.min(COLS - 8, paddle - 3)), PADDLE_Y, '#######')
  for (let k = 3; k >= 0; k--) {
    const [x, y] = path[Math.max(0, Math.floor(now / TICK) - k * 3)]
    put(g, x, y, k ? '.' : 'O')
  }
  return print(g)
}

function doctor(t: number) {
  const g = blank()
  const agents = [[7, 3], [36, 3], [7, 14], [36, 14]]
  const [cx, cy] = [21.5, 8.5]
  agents.forEach(([x, y], i) => {
    for (let k = 0; k <= 16; k++) put(g, x + ((cx - x) * k) / 16, y + ((cy - y) * k) / 16, '.')
    const at = bounce(t * 0.8 + i * 0.5)
    put(g, x + (cx - x) * at, y + (cy - y) * at, i % 2 ? '?' : '*')
  })
  const talking = Math.floor(t * 1.2) % 4
  agents.forEach(([x, y], i) => {
    const face = i === talking ? '(o o)' : '(- -)'
    put(g, x - 3, y - 1, '.-----.', false)
    put(g, x - 3, y, `|${face}|`, false)
    put(g, x - 3, y + 1, "'-----'", false)
  })
  const beat = Math.sin(t * 6) > 0.3
  const heart = beat
    ? ['  .---.  ', ' /  #  \\ ', '|  ###  |', ' \\  #  / ', "  '---'  "]
    : ['  .---.  ', ' /  +  \\ ', '|  +++  |', ' \\  +  / ', "  '---'  "]
  heart.forEach((line, i) => put(g, 17, 6 + i, line, false))
  return print(g)
}

const command = 'echo hello | tr a-z A-Z'
const tree = [
  '           [ pipe ]',
  '          /        \\',
  '     [ echo ]     [ tr ]',
  '        |          /   \\',
  '      hello      a-z   A-Z',
]
function shell(t: number) {
  const g = blank()
  const clock = t % 9
  const typed = Math.min(command.length, Math.floor(clock * 9))
  const cursor = Math.floor(t * 3) % 2 ? '_' : ' '
  put(g, 2, 2, `42sh$ ${command.slice(0, typed)}${clock < 3.2 ? cursor : ''}`)
  tree.forEach((line, i) => { if (clock > 3.2 + i * 0.4) put(g, 4, 5 + i * 1, line) })
  if (clock > 5.8) put(g, 2, 12, 'HELLO')
  if (clock > 6.2) put(g, 2, 14, `42sh$ ${cursor}`)
  return print(g)
}

const digits = '584271963'
const cell = (r: number, c: number) => digits[(r * 3 + Math.floor(r / 3) + c) % 9]
// A fixed shuffle: the order in which empty cells get solved.
const order = Array.from({ length: 81 }, (_, i) => (i * 37 + 11) % 81)
function sudoku(t: number) {
  const g = blank()
  const known = 30
  const solved = Math.min(81, known + Math.floor((t % 9) * 8))
  const rule = '+-------+-------+-------+'
  for (let r = 0; r < 9; r++) {
    const y = 3 + r + Math.floor(r / 3)
    if (r % 3 === 0) put(g, 9, y - 1, rule)
    let line = ''
    for (let c = 0; c < 9; c++) {
      const rank = order.indexOf(r * 9 + c)
      const value = rank < solved ? cell(r, c) : rank === solved ? '?' : '.'
      line += `${c % 3 ? '' : '| '}${value} `
    }
    put(g, 9, y, `${line}|`)
  }
  put(g, 9, 14, rule)
  put(g, 9, 16, solved === 81 ? 'done.' : 'thinking'.padEnd(8 + (Math.floor(t * 4) % 4), '.'))
  return print(g)
}

export const figures: Record<FigureName, Draw> = { ships, tracking, breakout, doctor, shell, sudoku }

/* ---- Two eyes for the contact section ---- */

export function eyes(t: number) {
  const g = blank()
  const open = t % 4.2 < 0.16 ? 0.08 : 1
  const lookX = Math.sin(t * 0.7) * 3.4
  const lookY = Math.sin(t * 1.1) * 1.2
  for (const cx of [10.5, 32.5]) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const dx = (x - cx) / 9.5
      const dy = (y - 8.5) / (6 * open)
      const r = dx * dx + dy * dy
      if (r > 1) continue
      const pupil = ((x - cx - lookX) / 3.6) ** 2 + ((y - 8.5 - lookY) / 2.2) ** 2
      g[y][x] = open < 1 ? '=' : pupil < 1 ? '@' : r > 0.76 ? '#' : pupil < 2 ? '+' : '.'
    }
  }
  return print(g)
}
