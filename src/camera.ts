import * as THREE from 'three'
import { RAD, TAU } from './orbits.ts'
import type { Body } from './catalog.ts'
import type { View } from './cosmos.ts'

const { clamp, lerp } = THREE.MathUtils
const FOV = 31
const span = 2 * Math.tan((FOV * RAD) / 2)
const center = new THREE.Vector3()

export class OrbitCamera {
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.025, 2600)
  target = new THREE.Vector3()
  view: View = 'Solar System'
  body?: Body
  width = innerWidth
  height = innerHeight
  private current = { theta: 0, phi: 0, range: 0, roll: 0, x: 0, y: 0 }
  private theta = 0
  private phi = 0
  private zoom = 1
  private changed = false

  constructor() {
    this.reset()
  }

  reset(view: View = this.view, body?: Body, position = center) {
    this.body = body
    this.view = view
    this.zoom = 1
    this.theta = body && body.name !== 'Sun' ? Math.atan2(-position.x, -position.z) + 1.04 : -27 * RAD
    this.phi = body ? 0.23 : view === 'Milky Way' ? 0.62 : 0.47
    this.changed = false
  }

  turn(dx: number, dy: number) {
    if (!this.changed) this.phi = this.current.phi
    this.changed = true
    const a = this.current.roll
    this.theta -= (dx * Math.cos(a) + dy * Math.sin(a)) * 0.005
    this.phi = clamp(this.phi + (dy * Math.cos(a) - dx * Math.sin(a)) * 0.005, -1.56, 1.56)
  }

  dolly(factor: number) {
    const limit = this.body
      ? this.body.name === 'Saturn'
        ? 4.1
        : 2.7
      : this.view === 'Solar System'
        ? 14
        : 7
    this.zoom = clamp(this.zoom * factor, this.body ? 0.075 : 0.4, limit)
  }

  update(seconds: number, focus = center) {
    const c = this.current
    const w = this.width,
      h = this.height,
      aspect = w / h
    const portrait = aspect < 0.94
    const solar = this.view === 'Solar System'
    const stacked = w <= 720 && h > 580
    const portraitMix = clamp((aspect - 0.45) * 2.25, 0, 1)
    let size = portrait ? Math.max(163 - 18 * portraitMix, 69 / aspect) : Math.max(76, 124 / aspect)
    let roll = portrait && solar ? -1.18 + 0.38 * portraitMix : -0.115
    let x = 0,
      y = -0.024
    let pitch = this.phi
    if (this.body) {
      size = (this.body.radius * (this.body.name === 'Saturn' ? 7 : 4.6)) / Math.min(1, aspect)
      x = stacked ? 0 : Math.min(0.195, 165 / w)
      y = stacked ? -132 / h : -0.025
      roll = 0
    } else if (!solar) {
      size = (this.view === 'Milky Way' ? 82 : 93) / Math.min(1, aspect)
    } else if (portrait && !this.changed) pitch = 0.32 + 0.21 * portraitMix
    const range = size / span / this.zoom
    const k = !c.range || seconds === Infinity ? 1 : 1 - Math.exp(-seconds * 7.6)
    c.range = lerp(c.range, range, k)
    c.phi = lerp(c.phi, pitch, k)
    c.theta += (THREE.MathUtils.euclideanModulo(this.theta - c.theta + Math.PI, TAU) - Math.PI) * k
    c.roll = lerp(c.roll, roll, k)
    c.x = lerp(c.x, x, k)
    c.y = lerp(c.y, y, k)
    this.target.lerp(focus, k)
    // Follow the precise center once the fly-in is complete.
    if (this.target.distanceTo(focus) < 0.01) this.target.copy(focus)
    const camera = this.camera
    camera.position.setFromSphericalCoords(c.range, Math.PI / 2 - c.phi, c.theta).add(this.target)
    camera.lookAt(this.target)
    camera.rotateZ(c.roll)
    camera.setViewOffset(w, h, -c.x * w, -c.y * h, w, h)
    camera.updateMatrixWorld()
  }

  get focalPixels() {
    return this.height / span
  }

  bind(element: HTMLElement, select: (x: number, y: number) => void, hover: (x: number, y: number) => void) {
    const fingers = new Map<number, THREE.Vector2>()
    const start = new THREE.Vector2()
    let dragging = false
    const gap = () => {
      const [a, b] = fingers.values()
      return a.distanceTo(b)
    }
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      element.setPointerCapture(event.pointerId)
      start.set(event.clientX, event.clientY)
      fingers.set(event.pointerId, start.clone())
      dragging = fingers.size > 1
    })
    element.addEventListener('pointermove', (event) => {
      const last = fingers.get(event.pointerId)
      const x = event.clientX,
        y = event.clientY
      if (!last) return hover(x, y)
      const dist = fingers.size === 2 ? gap() : 0
      if (!dragging && Math.hypot(start.x - x, start.y - y) > 4) dragging = true
      if (dragging && fingers.size === 1) this.turn(x - last.x, y - last.y)
      last.set(x, y)
      if (dist > 1) this.dolly(gap() / dist)
      if (dragging) element.style.cursor = 'grabbing'
    })
    const finish = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return
      if (event.type === 'pointerup' && !dragging) select(event.clientX, event.clientY)
      element.style.cursor = ''
    }
    element.addEventListener('pointerup', finish)
    element.addEventListener('pointercancel', finish)
    element.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        const dy = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
        this.dolly(Math.exp(-clamp(dy, -140, 140) * (event.ctrlKey ? 0.008 : 0.0015)))
      },
      { passive: false },
    )
  }
}
