import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  createElement,
  FastForward,
  Layers,
  Maximize,
  Minimize,
  Minus,
  Orbit,
  Pause,
  Play,
  Plus,
  Rewind,
  RotateCcw,
  Scan,
  Search,
  Sparkles,
  Galaxy,
  Volume2,
  VolumeX,
  X,
} from 'lucide'
import { bodies, type Body } from './catalog.ts'
import { Simulation, cosmicRates, layerNames } from './simulation.ts'
import type { View } from './cosmos.ts'
import { speeds } from './time.ts'
import { textureURL } from './surfaces.ts'

const icons = {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  FastForward,
  Layers,
  Maximize,
  Minus,
  Orbit,
  Pause,
  Plus,
  Rewind,
  RotateCcw,
  Scan,
  Search,
  Sparkles,
  OrbitSpiral: Galaxy,
  VolumeX,
  X,
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => el<HTMLButtonElement>(id)
const input = (id: string) => el<HTMLInputElement>(id)
const icon = (svg: typeof Pause) => createElement(svg, { 'aria-hidden': 'true' })
document.querySelectorAll<HTMLElement>('[data-i]').forEach((i) => {
  i.replaceWith(icon(icons[i.dataset.i as keyof typeof icons]))
})

function init() {
  const canvas = el<HTMLCanvasElement>('space')
  if (!canvas.getContext('webgl2', { antialias: true, stencil: true, powerPreference: 'high-performance' })) {
    el('error').hidden = false
    return
  }
  const sim = new Simulation(canvas, el('labels'))
  const { clock, camera } = sim
  const isSolar = () => sim.view === 'Solar System'
  const playing = () => (isSolar() ? clock.playing : sim.cosmicPlaying)
  const rateIndex = () => (isSolar() ? clock.speed : sim.cosmicSpeed)
  let panel: HTMLElement | null = null
  let trigger: HTMLElement | null = null

  function dismiss(restore = false) {
    if (!panel) return
    panel.hidden = true
    trigger?.setAttribute('aria-expanded', 'false')
    if (restore) trigger?.focus()
    panel = trigger = null
  }

  function togglePanel(btn: HTMLElement) {
    const next = el(btn.dataset.panel!)
    const open = panel === next
    dismiss()
    if (open) return
    panel = next
    panel.hidden = false
    trigger = btn
    btn.setAttribute('aria-expanded', 'true')
    if (next.id === 'finder') {
      input('query').value = ''
      search()
      input('query').focus()
    } else if (next.id === 'calendar') {
      const date = new Date(clock.time).toISOString()
      input('jump-date').value = date.slice(0, 10)
      input('jump-time').value = date.slice(11, 16)
    } else next.querySelector('button')?.focus({ preventScroll: true })
  }

  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((btn) => {
    btn.onclick = () => togglePanel(btn)
  })
  document
    .querySelectorAll<HTMLElement>('[data-dismiss]')
    .forEach((btn) => (btn.onclick = () => dismiss(true)))
  document.addEventListener('pointerdown', (e) => {
    if (panel && !panel.contains(e.target as Node) && !trigger?.contains(e.target as Node)) dismiss()
  })
  const views: View[] = ['Solar System', 'Milky Way', 'Universe']
  const menu = el('views').querySelectorAll('button')
  menu.forEach((btn, i) => {
    btn.onclick = () => sim.setView(views[i])
  })
  el('home').onclick = (e) => {
    e.preventDefault()
    sim.setView('Solar System')
  }
  el('plus').onclick = () => camera.dolly(1.28)
  el('minus').onclick = () => camera.dolly(1 / 1.28)
  const reset = () => sim.setView(sim.view)
  el('reset').onclick = el('overview').onclick = el('close').onclick = reset
  function step(direction: number) {
    const index = bodies.indexOf(sim.focusBody!)
    sim.focus(bodies[(index + direction + bodies.length) % bodies.length])
  }
  el('prevBody').onclick = () => step(-1)
  el('nextBody').onclick = () => step(1)

  const results = el('results')
  function search() {
    results.replaceChildren()
    const key = input('query').value.trim().toLowerCase()
    function row(name: string, kind: string, image: Element, action: () => void) {
      const btn = document.createElement('button')
      const type = document.createElement('small')
      type.textContent = kind
      btn.append(image, name, type)
      btn.onclick = action
      results.append(btn)
    }
    const matches = (name: string) => name.toLowerCase().includes(key)
    bodies
      .filter((b) => matches(b.name))
      .forEach((b) => {
        const image = document.createElement('span')
        image.className = 'thumb ' + b.name
        image.style.backgroundImage = 'url(' + textureURL(`2k_${b.texture}.jpg`) + ')'
        row(b.name, b.kind, image, () => sim.focus(b))
      })
    views.forEach((view, i) => {
      if (matches(view)) row(view, 'View', icon([Orbit, Galaxy, Sparkles][i]), () => sim.setView(view))
    })
    if (!results.childElementCount) {
      const empty = document.createElement('p')
      empty.textContent = 'No objects found'
      results.append(empty)
    }
  }
  input('query').oninput = search
  input('query').onkeydown = (e) => {
    const match = results.querySelector('button')
    if (e.key === 'Enter') match?.click()
    if (e.key === 'ArrowDown') match?.focus()
  }
  const keys = Object.keys(layerNames) as (keyof typeof layerNames)[]
  for (const key of keys) {
    const btn = document.createElement('button')
    btn.setAttribute('role', 'switch')
    btn.setAttribute('aria-checked', String(sim.layers[key]))
    btn.id = 'layer-' + key
    btn.append(layerNames[key], document.createElement('span'))
    btn.onclick = () => {
      sim.layers[key] = !sim.layers[key]
      btn.setAttribute('aria-checked', String(sim.layers[key]))
    }
    el('display').append(btn)
  }

  function control(id: string, label: string, svg: typeof Pause) {
    const btn = button(id)
    if (btn.getAttribute('aria-label') === label) return
    btn.setAttribute('aria-label', label)
    btn.replaceChildren(icon(svg))
  }
  const slider = input('speed')
  const playState = () => (playing() ? control('play', 'Pause', Pause) : control('play', 'Play', Play))
  function rate() {
    const n = rateIndex()
    const count = isSolar() ? speeds.length : cosmicRates.length
    slider.max = String(count - 1)
    slider.value = String(n)
    const label = isSolar() ? speeds[n].label : `${cosmicRates[n]} Myr / sec`
    el('rate').textContent = label
    slider.setAttribute('aria-valuetext', label)
    button('slower').disabled = n === 0
    button('faster').disabled = n === count - 1
    el('ruler').style.setProperty('--at', `${(n * 100) / (count - 1)}%`)
    playState()
  }
  function setRate(index: number) {
    index = Math.max(0, Math.min(Number(slider.max), index))
    if (isSolar()) clock.speed = index
    else sim.cosmicSpeed = index
    rate()
  }
  slider.oninput = () => setRate(slider.valueAsNumber)
  el('slower').onclick = () => setRate(rateIndex() - 1)
  el('faster').onclick = () => setRate(rateIndex() + 1)
  el('play').onclick = () => {
    if (isSolar()) clock.playing = !clock.playing
    else sim.cosmicPlaying = !sim.cosmicPlaying
    playState()
  }
  el('date-form').onsubmit = (e) => {
    e.preventDefault()
    clock.time = Date.parse(input('jump-date').value + 'T' + input('jump-time').value + 'Z')
    dismiss(true)
  }
  el('today').onclick = el('now').onclick = () => {
    if (isSolar()) {
      clock.time = Date.now()
      clock.speed = speeds.findIndex((s) => s.rate === 1000)
      clock.playing = true
    } else sim.cosmicTime = 0
    rate()
    dismiss()
  }
  function details(b: Body) {
    el('kind').textContent = b.kind
    el('details').style.setProperty('--tint', b.color)
    el('name').textContent = b.name
    el('diameter').textContent = b.diameter.toLocaleString('en-US') + ' km'
    el('rotation').textContent =
      b.spin < 2 ? (b.spin * 24).toFixed(2) + ' hours' : b.spin.toFixed(2) + ' days'
    el('distanceLabel').textContent = b.name === 'Moon' ? 'Distance to Earth' : 'Distance to Sun'
    el('distance').parentElement!.hidden = b.name === 'Sun'
    el('year').textContent = b.year
  }

  sim.onChange = () => {
    dismiss()
    document.title = 'Orbita — ' + (sim.focusBody?.name ?? sim.view)
    el('view').querySelector('span')!.textContent = sim.view
    menu.forEach((item, i) => {
      item.querySelector('.lucide-check')?.remove()
      if (views[i] === sim.view) {
        const check = icon(Check)
        check.classList.add('lucide-check')
        item.append(check)
      }
    })
    for (const key of keys) el('layer-' + key).hidden = !isSolar() && key !== 'labels'
    button('date').disabled = !isSolar()
    el('now').setAttribute('aria-label', isSolar() ? 'Return to now' : 'Reset elapsed time')
    el('details').hidden = !sim.focusBody
    if (sim.focusBody) details(sim.focusBody)
    rate()
  }
  const dates = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
  function write(id: string, text: string) {
    if (el(id).textContent !== text) el(id).textContent = text
  }
  sim.onTick = () => {
    if (isSolar()) {
      const date = new Date(clock.time)
      write('day', dates.format(date))
      write('utc', date.toISOString().slice(11, 16) + ' UTC')
      if (sim.focusBody)
        write(
          'distance',
          sim.focusBody.name === 'Moon'
            ? Math.round(sim.distance * 149597870.7).toLocaleString('en-US') + ' km'
            : sim.distance.toFixed(3) + ' AU',
        )
    } else {
      write('day', sim.cosmicTime.toFixed(1) + ' Myr')
      write('utc', 'Elapsed time')
    }
    playState()
  }
  sim.onChange()
  sim.onTick()

  if (!document.fullscreenEnabled) el('fullscreen').hidden = true
  el('fullscreen').onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  document.onfullscreenchange = () =>
    document.fullscreenElement
      ? control('fullscreen', 'Exit fullscreen', Minimize)
      : control('fullscreen', 'Enter fullscreen', Maximize)
  let audio: AudioContext | undefined
  el('sound').onclick = async () => {
    const enable = button('sound').getAttribute('aria-pressed') !== 'true'
    if (!audio) {
      audio = new AudioContext()
      const volume = audio.createGain()
      volume.gain.value = 0
      volume.gain.linearRampToValueAtTime(0.038, audio.currentTime + 1.8)
      volume.connect(audio.destination)
      for (const [i, hz] of [73.42, 110, 146.83, 220.2, 293.66, 440.5].entries()) {
        const osc = audio.createOscillator(),
          mod = audio.createOscillator()
        const level = audio.createGain(),
          modulation = audio.createGain()
        osc.frequency.value = hz
        mod.frequency.value = 0.037 + i * 0.0097
        level.gain.value = modulation.gain.value = 0.55 / (i + 1)
        mod.connect(modulation).connect(level.gain)
        osc.connect(level).connect(volume)
        osc.start()
        mod.start()
      }
    }
    if (enable) await audio.resume()
    else await audio.suspend()
    button('sound').setAttribute('aria-pressed', String(enable))
    control('sound', enable ? 'Mute ambient sound' : 'Enable ambient sound', enable ? Volume2 : VolumeX)
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return panel ? dismiss(true) : reset()
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target instanceof HTMLInputElement && e.target !== slider) return
    if (e.key === '/') {
      e.preventDefault()
      button('search').click()
    }
    if (e.key === '?') button('help').click()
    if (panel) return
    if (
      e.code === 'Space' &&
      !(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
    ) {
      e.preventDefault()
      if (!e.repeat) button('play').click()
    }
    if (e.key === '+' || e.key === '=') camera.dolly(1.2)
    if (e.key === '-') camera.dolly(1 / 1.2)
    if (e.target !== slider) {
      if (e.key === 'ArrowLeft') setRate(rateIndex() - 1)
      if (e.key === 'ArrowRight') setRate(rateIndex() + 1)
    }
  })
}
init()
