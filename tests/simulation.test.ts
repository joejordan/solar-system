import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bodies } from '../src/catalog.ts'
import { DAY, orbit, solveKepler, TAU } from '../src/orbits.ts'
import { MAX_TIME, MIN_TIME, SimulationClock, speeds } from '../src/time.ts'

test('Kepler solution satisfies the equation, including negative and multi-revolution times', () => {
  for (const e of [0, 0.0167, 0.206]) {
    for (const mean of [-52, -2, 0, 0.1, 0.7, 4.62, 10422]) {
      const E = solveKepler(mean, e)
      assert.ok(Math.abs(E - e * Math.sin(E) - (mean % TAU)) < 1e-10)
    }
  }
})

test('Earth near perihelion at J2000 moves counterclockwise seen from ecliptic north', () => {
  const earth = orbit('Earth', 0)
  const next = orbit('Earth', 1)
  const a = earth.point(earth.E),
    b = next.point(next.E)
  assert.ok(Math.abs(a.x + 0.177) < 0.001)
  assert.ok(Math.abs(a.z + 0.967) < 0.001)
  assert.ok(Math.abs(a.y) < 0.0001)
  assert.ok(b.x < a.x)
  assert.ok(orbit('Earth', 182).distance > 1.016)
})

test('Every orbit closes and preserves distance ratios on the compressed path', () => {
  for (const { name, axis } of bodies) {
    if (name === 'Sun') continue
    for (const t of [-365200, -50000, 0, 10000, 365200]) {
      const { E, point, distance } = orbit(name, t)
      const p = point(E)
      assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - distance) < 1e-9)
      const a = point(E, axis),
        b = point(E + TAU, axis)
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-9)
      assert.ok(Math.abs((a.x * distance) / Math.hypot(a.x, a.y, a.z) - p.x) < 1e-9)
    }
  }
})

test('Mercury completes an orbit in about 88 days and moves faster at perihelion', () => {
  function pos(t: number) {
    const trajectory = orbit('Mercury', t)
    return trajectory.point(trajectory.E)
  }
  function travel(t: number, span: number) {
    const a = pos(t),
      b = pos(t + span)
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  }
  assert.ok(travel(0, 87.969) < 0.0001)
  const days = Array.from({ length: 88 }, (_, n) => n).sort(
    (a, b) => orbit('Mercury', a).distance - orbit('Mercury', b).distance,
  )
  assert.ok(travel(days[0], 1) > travel(days[87], 1) * 1.45)
})

test('Moon orbits Earth in a sidereal month', () => {
  const first = orbit('Moon', 0),
    last = orbit('Moon', 27.32166)
  const a = first.point(first.E),
    b = last.point(last.E)
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < first.distance * 0.02)
})

test('Time controls pause, reverse, and stop at the supported boundaries', () => {
  const c = new SimulationClock()
  const start = c.time
  c.advance(4)
  assert.equal(c.time, start + DAY)
  c.playing = false
  c.advance(20)
  assert.equal(c.time, start + DAY)
  c.playing = true
  c.speed = speeds.findIndex((s) => s.rate === -DAY)
  c.advance(1)
  assert.equal(c.time, start)
  c.time = MIN_TIME + 6
  c.advance(1)
  assert.equal(c.time, MIN_TIME)
  assert.equal(c.playing, false)
  c.playing = true
  c.time = MAX_TIME - 6
  c.speed = speeds.length - 1
  c.advance(0.001)
  assert.equal(c.time, MAX_TIME)
  assert.equal(c.playing, false)
})
