import * as THREE from 'three'
import { orbit, DAY, J2000, TAU } from './orbits.ts'
import { bodies, type Body } from './catalog.ts'
import { makeSky, makeBelt } from './space.ts'
import { makeSurface } from './surfaces.ts'
import { OrbitCamera } from './camera.ts'
import { milkyWay, universe, type View } from './cosmos.ts'
import { SimulationClock } from './time.ts'

function orbitLine(body: Body) {
  const geo = new THREE.BufferGeometry()
  const samples = 384
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((samples + 1) * 3), 3))
  geo.setAttribute(
    'fraction',
    new THREE.Float32BufferAttribute(
      Array.from({ length: samples + 1 }, (_, i) => i / samples),
      1,
    ),
  )
  const material = new THREE.ShaderMaterial({
    // Hide guide lines wherever the opaque planetary disks have drawn.
    stencilWrite: true,
    stencilFunc: THREE.EqualStencilFunc,
    stencilRef: 0,
    uniforms: {
      positionOnOrbit: { value: 0 },
      tint: { value: new THREE.Color(body.color).convertLinearToSRGB() },
      opacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float fraction;
      varying float progress;
      void main() {
        progress=fraction;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying float progress;
      uniform float positionOnOrbit, opacity;
      uniform vec3 tint;
      void main() {
        float tail=pow(1.-fract(positionOnOrbit-progress),5.);
        vec3 color=mix(vec3(.62,.69,.81),tint,.13+tail*.77);
        gl_FragColor=vec4(color,(.34+.54*tail)*opacity);
      }
    `,
  })
  const line = new THREE.Line(geo, material)
  line.frustumCulled = false
  let epoch = Infinity
  function place(days: number, el: ReturnType<typeof orbit>) {
    const interval = body.name === 'Moon' ? 0.5 : 60
    if (Math.abs(days - epoch) > interval) {
      epoch = days
      const attr = geo.getAttribute('position')
      for (let i = 0; i <= samples; i++) {
        const p = el.point((i / samples) * TAU, body.axis)
        attr.setXYZ(i, p.x, p.y, p.z)
      }
      attr.needsUpdate = true
    }
    material.uniforms.positionOnOrbit.value = el.E / TAU
  }
  return { line, place }
}

function makePlanet(body: Body, labels: HTMLElement, onSelect: (body: Body) => void) {
  const { root, update } = makeSurface(body)
  const line = body.name === 'Sun' ? undefined : orbitLine(body)
  const label = document.createElement('button')
  label.className = 'label'
  label.textContent = body.name
  label.style.setProperty('--tint', body.color)
  label.addEventListener('click', () => onSelect(body))
  labels.append(label)
  return { body, root, line, label, update, distance: 0, screen: new THREE.Vector3(), radius: 0 }
}

type Object3D = ReturnType<typeof makePlanet>
export const layerNames = {
  paths: 'Orbit paths',
  labels: 'Object labels',
  belt: 'Asteroid belt',
  sky: 'Milky Way sky',
}

export class Simulation {
  clock = new SimulationClock()
  cosmicTime = 0
  cosmicPlaying = true
  cosmicSpeed = 4
  camera = new OrbitCamera()
  layers = { paths: true, labels: true, belt: true, sky: true }
  onChange = () => {}
  onTick = () => {}
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private solar = new THREE.Group()
  private sky = makeSky()
  private belt = makeBelt()
  private galaxy?: ReturnType<typeof milkyWay>
  private universe?: ReturnType<typeof universe>
  private planets: Object3D[]
  private earth: Object3D
  private selected?: Object3D
  private marker = document.createElement('button')
  private previous = 0
  private pointer = new THREE.Vector2(-100, -100)

  constructor(canvas: HTMLCanvasElement, labels: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    })
    this.scene.background = new THREE.Color(0x03050c)
    this.scene.add(this.sky.sky, this.solar)
    this.solar.add(this.belt)
    this.planets = bodies.map((body) => {
      const planet = makePlanet(body, labels, (body) => this.focus(body))
      this.solar.add(planet.root)
      if (planet.line) this.solar.add(planet.line.line)
      return planet
    })
    this.earth = this.planets.find((p) => p.body.name === 'Earth')!
    this.marker.className = 'marker'
    this.marker.hidden = true
    this.marker.onclick = () => this.setView(this.view === 'Universe' ? 'Milky Way' : 'Solar System')
    labels.append(this.marker)
    this.camera.bind(
      canvas,
      (x, y) => {
        const hit = this.hit(x, y)
        if (hit) this.focus(hit.body)
      },
      (x, y) => this.pointer.set(x, y),
    )
    canvas.onpointerleave = () => this.pointer.set(-100, -100)
    window.addEventListener('resize', this.resize)
    document.addEventListener('visibilitychange', () => {
      this.previous = 0
    })
    this.resize()
    requestAnimationFrame(this.frame)
  }

  get view() {
    return this.camera.view
  }
  get focusBody() {
    return this.selected?.body
  }
  get distance() {
    return this.selected?.distance ?? 0
  }

  private resize = () => {
    const w = innerWidth,
      h = innerHeight
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3_800_000 / (w * h))))
    this.renderer.setSize(w, h, false)
    this.camera.width = w
    this.camera.height = h
  }

  setView(view: View) {
    const crossScale = this.view !== view
    this.solar.visible = view === 'Solar System'
    if (view === 'Milky Way' && !this.galaxy) {
      this.galaxy = milkyWay()
      this.scene.add(this.galaxy)
    }
    if (view === 'Universe' && !this.universe) {
      this.universe = universe()
      this.scene.add(this.universe)
    }
    if (this.galaxy) this.galaxy.visible = view === 'Milky Way'
    if (this.universe) this.universe.visible = view === 'Universe'
    this.marker.textContent = view === 'Universe' ? 'Milky Way' : 'Solar System'
    this.selected = undefined
    this.camera.reset(view)
    if (crossScale) this.camera.update(Infinity)
    this.onChange()
  }

  focus(body: Body) {
    if (!this.solar.visible) this.setView('Solar System')
    const selected = this.planets.find((p) => p.body === body)!
    this.selected = selected
    this.camera.reset(this.view, body, selected.root.position)
    this.onChange()
  }

  private hit(x: number, y: number) {
    if (!this.solar.visible) return
    return this.planets
      .filter(({ screen, radius }) => radius && Math.hypot(screen.x - x, screen.y - y) < Math.max(13, radius))
      .sort((a, b) => a.screen.z - b.screen.z)[0]
  }

  private updateSolar(dt: number) {
    this.clock.advance(dt)
    const days = (this.clock.time - J2000) / DAY
    const earth = this.earth.root.position
    const selected = this.selected
    const prior = selected?.root.position.clone()
    for (const p of this.planets) {
      const { body, line, root } = p
      if (line && body.name !== 'Sun') {
        const el = orbit(body.name, days)
        const pos = el.point(el.E, body.axis)
        root.position.set(pos.x, pos.y, pos.z)
        p.distance = el.distance
        const moon = body.name === 'Moon'
        if (moon) {
          root.position.add(earth)
          line.line.position.copy(earth)
        }
        line.line.visible = this.layers.paths && (!moon || this.focusBody?.name === 'Earth')
        line.line.material.uniforms.opacity.value = selected ? 0.13 : 1
        if (line.line.visible) line.place(days, el)
      }
      p.update(days)
    }
    if (selected && prior) this.camera.target.sub(prior).add(selected.root.position)
    this.camera.update(dt, selected?.root.position)
    this.belt.visible = this.layers.belt
    const uniforms = this.belt.material.uniforms
    uniforms.days.value = days
    uniforms.scale.value = this.renderer.getPixelRatio() * this.camera.height * 0.22
    uniforms.opacity.value = selected ? 0.15 : 0.77
    const canvas = this.renderer.domElement
    const hovered = this.projectLabels()
    if (canvas.style.cursor !== 'grabbing') {
      canvas.style.cursor = hovered ? 'pointer' : 'grab'
    }
  }

  private projectLabels() {
    const { camera, width, height, focalPixels } = this.camera
    for (const p of this.planets) {
      const v = p.screen.copy(p.root.position).applyMatrix4(camera.matrixWorldInverse)
      p.radius = v.z < 0 ? (p.body.radius * focalPixels) / -v.z : 0
      v.applyMatrix4(camera.projectionMatrix)
      v.set(width * (0.5 + v.x / 2), height * (0.5 - v.y / 2), v.z)
    }
    const hovered = this.hit(this.pointer.x, this.pointer.y)
    const occupied: { x: number; y: number }[] = []
    const small = width < 700
    for (const p of this.planets) {
      const { radius, label, screen, body } = p
      const skip =
        !this.layers.labels ||
        (this.selected && !(this.focusBody?.name === 'Earth' && body.name === 'Moon')) ||
        !radius ||
        radius > height * 0.35 ||
        (body.name === 'Moon' && radius < 7)
      const hiddenByPlanet = this.planets.some(
        (q) =>
          q !== p &&
          q.screen.z < screen.z &&
          Math.hypot(screen.x - q.screen.x, screen.y - q.screen.y) < q.radius,
      )
      const visible =
        !skip && !hiddenByPlanet && screen.x >= 0 && screen.x <= width && screen.y >= 0 && screen.y <= height
      label.classList.toggle('over', hovered === p)
      let placed = false
      if (visible) {
        const offset = radius * (body.name === 'Saturn' ? 1.35 : 1) + (small ? 12 : 16)
        const side = radius + (small ? 29 : 38)
        const choices = [
          [0, offset],
          [0, -offset],
          [side, 0],
          [-side, 0],
        ]
        for (const [dx, dy] of choices) {
          const x = screen.x + dx,
            y = screen.y + dy
          if (x < 26 || x > width - 26 || y < 18 || y > height - 12) continue
          if (small && x > width - 75 && Math.abs(y - height * (this.selected ? 0.29 : 0.43)) < 78) continue
          const overlap = occupied.some(
            (t) => Math.abs(t.x - x) < (small ? 53 : 71) && Math.abs(t.y - y) < 23,
          )
          const covered = this.planets.some(
            (q) =>
              q !== p &&
              q.radius > 0 &&
              !(q.body.name === 'Moon' && q.radius < 4) &&
              Math.hypot(Math.max(0, Math.abs(x - q.screen.x) - (small ? 17 : 24)), y - q.screen.y) <
                q.radius + 8,
          )
          if (overlap || covered) continue
          label.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
          occupied.push({ x, y })
          placed = true
          break
        }
      }
      if (label.hidden !== !placed) label.hidden = !placed
    }
    return hovered
  }

  private updateCosmos(dt: number) {
    if (this.cosmicPlaying) this.cosmicTime += dt * cosmicRates[this.cosmicSpeed]
    this.camera.update(dt)
    const galactic = this.view === 'Milky Way'
    const model = galactic ? this.galaxy! : this.universe!
    model.material.uniforms.time.value = this.cosmicTime
    model.material.uniforms.scale.value =
      this.renderer.getPixelRatio() * this.camera.height * (galactic ? 0.23 : 29)
    const a = 0.47 + (this.cosmicTime * TAU) / 230
    const screen = new THREE.Vector3()
    if (galactic) screen.set(26 * Math.cos(a), 0, -26 * Math.sin(a))
    screen.project(this.camera.camera)
    this.marker.hidden = !this.layers.labels || screen.z > 1
    this.marker.style.left = `${50 + 50 * screen.x}%`
    this.marker.style.top = `${50 - 50 * screen.y}%`
    for (const p of this.planets) if (!p.label.hidden) p.label.hidden = true
  }

  private frame = (now: number) => {
    const dt = this.previous ? Math.min(0.25, (now - this.previous) / 1000) : 0
    this.previous = now
    if (this.solar.visible) {
      if (!this.marker.hidden) this.marker.hidden = true
      this.updateSolar(dt)
    } else this.updateCosmos(dt)
    this.sky.update(
      this.camera.camera,
      this.renderer.getPixelRatio(),
      this.layers.sky && this.solar.visible ? 1 : 0,
    )
    this.renderer.render(this.scene, this.camera.camera)
    this.onTick()
    requestAnimationFrame(this.frame)
  }
}

export const cosmicRates = [-25, -10, -5, -1, 1, 5, 10, 25]
