import * as THREE from 'three'
import type { Body } from './catalog.ts'
import { RAD, TAU } from './orbits.ts'

const loader = new THREE.TextureLoader()
const maps = import.meta.glob<string>('../assets/textures/*', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function textureURL(file: string) {
  return maps['../assets/textures/' + file]
}

export function loadMap(file: string) {
  const map = loader.load(textureURL(file))
  map.wrapS = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

const globe = new THREE.SphereGeometry(1, 96, 64)
const sphereVertex = `
  varying vec2 tex;
  varying vec3 n, eye;
  void main() {
    tex = uv;
    vec4 p = modelMatrix * vec4(position,1.);
    n = normalize(mat3(modelMatrix) * normal);
    eye = cameraPosition - p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`

// Work in the maps' display color space, with a soft terminator and a little
// fill light so small, backlit planets are still legible in the overview.
const planetFragment = `
  varying vec2 tex;
  varying vec3 n, eye;
  uniform vec3 lightDir, haze;
  uniform sampler2D surface;
  #ifdef EARTH
    uniform sampler2D clouds, cities;
    uniform float wind;
  #endif
  #ifdef SATURN
    uniform vec3 pole;
    uniform sampler2D rings;
  #endif
  void main() {
    vec3 N = normalize(n), V = normalize(eye);
    float cosA = dot(N, lightDir);
    float face = max(dot(N,V),0.);
    float light = pow(clamp((cosA + .18)/1.18, 0., 1.), .52);
    vec3 pigment = texture2D(surface,tex).rgb;
    vec3 shine = vec3(0.);
    #ifdef EARTH
      float veil = texture2D(clouds,tex+vec2(wind,0.)).r;
      float sea = smoothstep(.05,.18,pigment.b-pigment.r);
      pigment *= mix(vec3(1.19,1.17,1.08),vec3(.72,1.14,1.48),sea);
      pigment = mix(pigment,vec3(1.),min(1.,veil*1.18));
      shine += vec3(.75,.89,1.)*pow(max(0.,dot(V,reflect(-lightDir,N))),38.)*sea*(1.-veil)*.68;
      shine += texture2D(cities,tex).rgb*(1.-smoothstep(-.35,.06,cosA))*.95;
    #endif
    #ifdef SATURN
      float h = dot(lightDir,pole);
      if(abs(h)>.001) {
        float t = -dot(N,pole)/h;
        float r = length(N+lightDir*t);
        if(t>0. && r>1.19 && r<2.32)
          light *= 1.-.62*texture2D(rings,vec2((r-1.19)/1.13,.5)).a;
      }
    #endif
    vec3 fill = vec3(.205,.219,.252) * (.54+.46*face);
    float bounced = max(0.,-dot(lightDir,V)) * face;
    fill += vec3(.28,.30,.32) * bounced;
    vec3 color = pigment * (fill + light * vec3(.98,.96,.92)) + shine;
    float rim = pow(1.-face,3.) * (.16+.84*smoothstep(-.43,.6,cosA));
    color += haze * rim;
    gl_FragColor = vec4(color,1.);
  }
`

const sunFragment = `
  varying vec2 tex;
  varying vec3 n, eye;
  uniform sampler2D surface;
  uniform float wind;
  void main() {
    float view = clamp(dot(normalize(n),normalize(eye)),0.,1.);
    vec3 solar = texture2D(surface,tex).rgb;
    vec3 fine = texture2D(surface,tex*vec2(2.,2.)+vec2(wind,0.)).rgb;
    float heat = .66*solar.g+.34*fine.g + .22*(view-.55);
    vec3 color = mix(vec3(1.,.29,.014),vec3(1.,.88,.23),smoothstep(.16,.7,heat));
    color += vec3(0.,.24,.65)*smoothstep(.5,.94,heat);
    color += vec3(0.,.42,.14)*pow(1.-view,3.);
    gl_FragColor = vec4(color,1.);
  }
`

function corona(radius: number, wind: THREE.IUniform<number>) {
  // A camera-facing atmospheric layer. Its center and scale track the Sun
  // in view space so it is also occluded by transiting planets.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { radius: { value: radius }, wind },
      vertexShader: `
      uniform float radius;
      varying vec2 p;
      void main() {
        p = position.xy * 18.;
        vec4 center = modelViewMatrix * vec4(0.,0.,0.,1.);
        center.xy += p * radius;
        gl_Position = projectionMatrix * center;
      }
    `,
      fragmentShader: `
      varying vec2 p;
      uniform float wind;
      float rand(vec2 q) {
        vec3 p3 = fract(q.xyx*vec3(.1031,.1030,.0973));
        p3 += dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 q) {
        vec2 a=floor(q), b=fract(q);
        b=b*b*(3.-2.*b);
        return mix(mix(rand(a), rand(a+vec2(1.,0.)),b.x),
                   mix(rand(a+vec2(0.,1.)),rand(a+1.),b.x),b.y);
      }
      void main() {
        float r=length(p);
        if(r<.98 || r>8.99) discard;
        float d=max(0.,r-1.);
        vec2 dir=p/r;
        float t=wind*40.;
        float rays=.5*noise(dir*23.+t*.08)+.3*noise(dir*59.)+.2*noise(dir*129.);
        float brightness=.91+.4*rays*rays;
        vec3 halo=vec3(1.,.46,.13)*(.52*exp(-1.04*d)+.11*exp(-.52*d))*brightness;
        if(d<1.3) {
          float flames=.5*noise(dir*14.+p*6.-t)+.3*noise(p*34.-t)+.2*noise(p*70.);
          float arc=exp(-abs(flames-.57)*14.)*exp(-d*12.);
          halo+=vec3(1.,.27,.012)*exp(-d*(12.-rays*7.))*(flames+.1)*1.4;
          halo+=vec3(1.,.49,.06)*(arc*1.1+.9*exp(-38.*d));
        }
        gl_FragColor=vec4(halo,1.);
      }
    `,
    }),
  )
  glow.frustumCulled = false
  glow.renderOrder = 2
  return glow
}

function saturnRings(texture: THREE.Texture, lightDir: THREE.Vector3) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.19, 2.32, 192),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { rings: { value: texture }, lightDir: { value: lightDir } },
      vertexShader: `
      varying vec3 ray;
      void main() {
        ray = normalize(mat3(modelMatrix)*position)*length(position.xy);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec3 ray;
      uniform sampler2D rings;
      uniform vec3 lightDir;
      void main() {
        float r=length(ray);
        vec4 dust=texture2D(rings,vec2((r-1.19)/1.13,.5));
        float shade=dot(ray,lightDir)<0. ? smoothstep(.94,1.02,length(cross(ray,lightDir))) : 1.;
        vec3 color=dust.rgb*vec3(1.34,1.28,1.19)*(.24+.76*shade);
        gl_FragColor=vec4(color, min(1.,dust.a*1.28));
      }
    `,
    }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.renderOrder = 3
  return ring
}

export function makeSurface(body: Body) {
  const root = new THREE.Group()
  const axis = new THREE.Group()
  root.add(axis)
  axis.scale.setScalar(body.radius)
  axis.rotation.order = 'YXZ'
  axis.rotation.y = body.name === 'Saturn' ? -0.34 : 0.3
  axis.rotation.z = body.tilt * RAD
  const lightDir = new THREE.Vector3()
  const wind = { value: 0 }
  const sun = body.name === 'Sun'
  const earth = body.name === 'Earth'
  const saturn = body.name === 'Saturn'
  const strength = earth ? 1.45 : body.name === 'Mars' ? 0.93 : 0.45
  const haze = new THREE.Color(body.color).convertLinearToSRGB().multiplyScalar(strength)
  const material = new THREE.ShaderMaterial({
    stencilWrite: true,
    stencilRef: 1,
    stencilZPass: THREE.ReplaceStencilOp,
    uniforms: {
      surface: { value: loadMap(`2k_${body.texture}.jpg`) },
      lightDir: { value: lightDir },
      haze: { value: haze },
      wind,
    },
    vertexShader: sphereVertex,
    fragmentShader: sun ? sunFragment : planetFragment,
  })
  if (earth) {
    material.defines.EARTH = 1
    material.uniforms.clouds = { value: loadMap('2k_earth_clouds.jpg') }
    material.uniforms.cities = { value: loadMap('2k_earth_nightmap.jpg') }
    const atmosphere = new THREE.Mesh(
      globe,
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: sphereVertex,
        uniforms: { lightDir: { value: lightDir } },
        fragmentShader: `
        varying vec3 n,eye;
        uniform vec3 lightDir;
        void main() {
          float f=abs(dot(normalize(n),normalize(eye)));
          float l=clamp(dot(normalize(n),lightDir)+.5,0.,1.);
          gl_FragColor=vec4(vec3(.13,.50,1.),pow(f/.355,3.)*l*.77);
        }
      `,
      }),
    )
    atmosphere.scale.setScalar(1.065)
    axis.add(atmosphere)
  }
  if (saturn) {
    material.defines.SATURN = 1
    material.uniforms.pole = { value: new THREE.Vector3(0, 1, 0).applyQuaternion(axis.quaternion) }
    const rings = loadMap('2k_saturn_ring_alpha.png')
    material.uniforms.rings = { value: rings }
    axis.add(saturnRings(rings, lightDir))
  }
  if (sun) root.add(corona(body.radius, wind))
  const sphere = new THREE.Mesh(globe, material)
  axis.add(sphere)
  function update(days: number) {
    lightDir.copy(root.position).negate().normalize()
    sphere.rotation.y = ((days / body.spin) % 1) * TAU + 0.8
    wind.value = (days % 1000) * 0.012
  }
  return { root, update }
}
