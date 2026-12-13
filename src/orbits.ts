export const DAY = 86_400_000
export const J2000 = Date.UTC(2000, 0, 1, 12)
export const RAD = Math.PI / 180
export const TAU = Math.PI * 2

// JPL Solar System Dynamics, Approximate Positions of the Planets, tables 2a and 2b.
// Each row gives [a, e, I, L, longitude of perihelion, ascending node], then
// the rates per Julian century and (for the giant planets) corrections to M.
const elements = {
  Mercury: [
    [0.38709843, 0.20563661, 7.00559432, 252.25166724, 77.45771895, 48.33961819],
    [0, 0.00002123, -0.00590158, 149472.67486623, 0.15940013, -0.12214182],
  ],
  Venus: [
    [0.72332102, 0.00676399, 3.39777545, 181.9797085, 131.76755713, 76.67261496],
    [-0.00000026, -0.00005107, 0.00043494, 58517.8156026, 0.05679648, -0.27274174],
  ],
  Earth: [
    [1.00000018, 0.01673163, -0.00054346, 100.46691572, 102.93005885, -5.11260389],
    [-0.00000003, -0.00003661, -0.01337178, 35999.37306329, 0.3179526, -0.24123856],
  ],
  Mars: [
    [1.52371243, 0.09336511, 1.85181869, -4.56813164, -23.91744784, 49.71320984],
    [0.00000097, 0.00009149, -0.00724757, 19140.29934243, 0.45223625, -0.26852431],
  ],
  Jupiter: [
    [5.20248019, 0.0485359, 1.29861416, 34.33479152, 14.27495244, 100.29282654],
    [-0.00002864, 0.00018026, -0.00322699, 3034.90371757, 0.18199196, 0.13024619],
    [-0.00012452, 0.0606406, -0.35635438, 38.35125],
  ],
  Saturn: [
    [9.54149883, 0.05550825, 2.49424102, 50.07571329, 92.86136063, 113.63998702],
    [-0.00003065, -0.00032044, 0.00451969, 1222.11494724, 0.54179478, -0.25015002],
    [0.00025899, -0.13434469, 0.87320147, 38.35125],
  ],
  Uranus: [
    [19.18797948, 0.0468574, 0.77298127, 314.20276625, 172.43404441, 73.96250215],
    [-0.00020455, -0.0000155, -0.00180155, 428.49512595, 0.09266985, 0.05739699],
    [0.00058331, -0.97731848, 0.17689245, 7.67025],
  ],
  Neptune: [
    [30.06952752, 0.00895439, 1.7700552, 304.22289287, 46.68158724, 131.78635853],
    [0.00006447, 0.00000818, 0.000224, 218.46515314, 0.01009938, -0.00606302],
    [-0.00041348, 0.68346318, -0.10162547, 7.67025],
  ],
}

export type Planet = keyof typeof elements
export type BodyName = Planet | 'Sun' | 'Moon'

export function solveKepler(mean: number, eccentricity: number) {
  const m = mean % TAU
  let E = m
  for (let step = 0; step < 7; step++) {
    const delta = (E - eccentricity * Math.sin(E) - m) / (1 - eccentricity * Math.cos(E))
    E -= delta
    if (Math.abs(delta) < 1e-11) break
  }
  return E
}

function ellipse(a: number, e: number, inclination: number, peri: number, node: number, mean: number) {
  const c = Math.cos(node),
    s = Math.sin(node)
  const w = Math.cos(peri - node),
    v = Math.sin(peri - node)
  const ci = Math.cos(inclination),
    si = Math.sin(inclination)
  const E = solveKepler(mean, e)
  // The ecliptic XY plane maps to X,-Z in Three.js, with north along Y.
  function point(angle: number, size = a) {
    const u = size * (Math.cos(angle) - e)
    const t = size * Math.sqrt(1 - e * e) * Math.sin(angle)
    const x = w * u - v * t
    const y = v * u + w * t
    return { x: c * x - s * y * ci, y: y * si, z: -s * x - c * y * ci }
  }
  return { E, point, distance: a * (1 - e * Math.cos(E)) }
}

export function orbit(name: Exclude<BodyName, 'Sun'>, days: number) {
  if (name === 'Moon') {
    // Mean lunar orbit, including nodal regression and apsidal precession.
    const peri = 83.353 + 0.111404 * days
    return ellipse(
      384400 / 149597870.7,
      0.0549,
      5.145 * RAD,
      peri * RAD,
      (125.045 - 0.052954 * days) * RAD,
      (218.316 + 13.176396 * days - peri) * RAD,
    )
  }
  const T = days / 36525
  const [base, rate, corrections] = elements[name]
  const [a, e, i, lon, peri, node] = base.map((value, j) => value + rate[j] * T)
  let m = lon - peri
  if (corrections) {
    const [b, c, s, f] = corrections
    m += b * T * T + c * Math.cos(f * T * RAD) + s * Math.sin(f * T * RAD)
  }
  return ellipse(a, e, i * RAD, peri * RAD, node * RAD, m * RAD)
}
