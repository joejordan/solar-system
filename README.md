<img src="assets/orbita.svg" width="56" height="56" alt="">

# Orbita

Explore the Solar System, Milky Way, and Universe in Three.js. The browser needs WebGL 2. All artwork, fonts, and sounds run locally.

## Run

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run dev
```

Run `npm run build:offline` to create a single file at `offline/Orbita.html`. Open it directly in a browser. For static hosting, use `npm run build` and serve the contents of `dist/`. Run `npm test` for the orbital and time controls tests.

## Explore

- Drag to orbit and scroll or pinch to zoom. Select a planet or its label to follow it. Press `Esc` to return to the overview.
- Press `/` to search. The view menu at the upper left takes you out to the Milky Way or Universe. Select the labeled marker to return to a smaller scale.
- Press `Space` to pause or resume. Adjust speed with the tick marks or arrow keys. Move left of center for reverse time.
- Select the date to jump to a UTC time between 1000 and 3000. The circular arrow returns to the present at real-time speed.
- Layers controls the orbit paths, object labels, asteroid belt, and sky panorama.

## Model

The simulation starts on July 16, 2027, at six simulated hours per second. This opening view keeps the planets separated. Each planet follows an inclined ellipse computed from [JPL's approximate planetary elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html), tables 2a and 2b. The Earth uses the Earth–Moon barycenter as an approximation. The Moon follows a [mean orbit with precession](https://eclipse.gsfc.nasa.gov/help/moonorbit.html). The clock uses UTC in place of dynamical time.

The display enlarges bodies and compresses each orbit independently. Read the details panel for physical diameters and distances. Spin periods and axial tilts are approximate, and surface orientations are artistic. The asteroid belt and star fields are procedural. This model is for exploration and is unsuitable for predicting eclipses or transits.

The two larger views share an elapsed clock in millions of years. The Solar System retains its date while you explore them. The Milky Way has differential rotation and a [roughly 230-million-year solar orbit](https://science.nasa.gov/sun/facts/). The Universe uses synthetic clusters with an illustrative [Hubble expansion rate](https://science.nasa.gov/mission/hubble/science/science-behind-the-discoveries/hubble-constant-and-tension/) of 70 km/s/Mpc. The expansion factor is bounded for visibility. Neither view represents a survey of individual objects.

## Credits

- Planet, Sun, Moon, ring, cloud, and sky maps from [Solar System Scope](https://www.solarsystemscope.com/textures/), distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The renderer adjusts color and lighting and combines texture layers.
- Physical parameters from [JPL Solar System Dynamics](https://ssd.jpl.nasa.gov/planets/phys_par.html) and [NASA's Moon Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html).
- [Three.js](https://threejs.org/), [Lucide](https://lucide.dev/), and the [Inter](https://fontsource.org/fonts/inter) and [Space Grotesk](https://fontsource.org/fonts/space-grotesk) typefaces.
