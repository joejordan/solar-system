import type { BodyName } from './orbits.ts'

export interface Body {
  name: BodyName
  kind: string
  texture: string
  color: string
  radius: number // display units
  axis: number // compressed orbit size
  diameter: number // km, twice the mean radius
  tilt: number // degrees
  spin: number // sidereal days, prograde about the tilted axis
  year: string
}

export const bodies: Body[] = [
  {
    name: 'Sun',
    kind: 'G-type star',
    texture: 'sun',
    color: '#ffb24b',
    radius: 4.45,
    axis: 0,
    diameter: 1391400,
    tilt: 7.25,
    spin: 25.38,
    year: '230 million years',
  },
  {
    name: 'Mercury',
    kind: 'Rocky planet',
    texture: 'mercury',
    color: '#c5b6a3',
    radius: 0.83,
    axis: 12.5,
    diameter: 4879,
    tilt: 0.034,
    spin: 58.646,
    year: '88 days',
  },
  {
    name: 'Venus',
    kind: 'Rocky planet',
    texture: 'venus_atmosphere',
    color: '#ffcb89',
    radius: 1.28,
    axis: 18.5,
    diameter: 12104,
    tilt: 177.36,
    spin: 243.025,
    year: '224.7 days',
  },
  {
    name: 'Earth',
    kind: 'Rocky planet',
    texture: 'earth_daymap',
    color: '#65b4ff',
    radius: 1.55,
    axis: 24,
    diameter: 12742,
    tilt: 23.44,
    spin: 0.99726968,
    year: '365.26 days',
  },
  {
    name: 'Mars',
    kind: 'Rocky planet',
    texture: 'mars',
    color: '#ff8865',
    radius: 1.1,
    axis: 30,
    diameter: 6779,
    tilt: 25.19,
    spin: 1.02595676,
    year: '687 days',
  },
  {
    name: 'Jupiter',
    kind: 'Gas giant',
    texture: 'jupiter',
    color: '#efb98b',
    radius: 3.72,
    axis: 41.5,
    diameter: 139822,
    tilt: 3.13,
    spin: 0.41354,
    year: '11.86 years',
  },
  {
    name: 'Saturn',
    kind: 'Gas giant',
    texture: 'saturn',
    color: '#ebcd95',
    radius: 3.06,
    axis: 52,
    diameter: 116464,
    tilt: 26.73,
    spin: 0.44401,
    year: '29.45 years',
  },
  {
    name: 'Uranus',
    kind: 'Ice giant',
    texture: 'uranus',
    color: '#8de9ef',
    radius: 2.12,
    axis: 63.5,
    diameter: 50724,
    tilt: 97.77,
    spin: 0.71833,
    year: '84.02 years',
  },
  {
    name: 'Neptune',
    kind: 'Ice giant',
    texture: 'neptune',
    color: '#759aff',
    radius: 2,
    axis: 74,
    diameter: 49244,
    tilt: 28.32,
    spin: 0.67125,
    year: '164.79 years',
  },
  {
    name: 'Moon',
    kind: 'Natural satellite',
    texture: 'moon',
    color: '#c2ccd6',
    radius: 0.42,
    axis: 3.4,
    diameter: 3475,
    tilt: 1.54,
    spin: 27.32166,
    year: '27.32 days',
  },
]
