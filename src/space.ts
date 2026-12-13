import * as THREE from 'three'
import { TAU } from './orbits.ts'
import { loadMap } from './surfaces.ts'

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function makeSky() {
  const sky = new THREE.Group()
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        panorama: { value: loadMap('8k_stars_milky_way.jpg') },
        intensity: { value: 1 },
      },
      vertexShader: `
      varying vec2 tex;
      void main() {
        tex=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 tex;
      uniform sampler2D panorama;
      uniform float intensity;
      void main() {
        vec3 dust=texture2D(panorama, tex, .55).rgb;
        vec3 space=vec3(.011,.019,.042);
        vec3 nebula=dust.bgr*vec3(.22,.21,.24)+dust*vec3(.61,.76,.96);
        gl_FragColor=vec4(space+intensity*nebula/(1.+2.25*nebula),1.);
      }
    `,
    }),
  )
  backdrop.rotation.order = 'YXZ'
  backdrop.rotation.set(-0.47, (-27 * Math.PI) / 180, -0.115)
  backdrop.rotateZ(0.43).rotateX(0.046).rotateY(1.31)
  backdrop.renderOrder = -3
  sky.add(backdrop)
  const random = randomSequence(10)
  const stars = new THREE.BufferGeometry()
  const positions = [],
    traits = []
  for (let j = 0; j < 58_000; j++) {
    const y = random() * 2 - 1,
      a = random() * TAU,
      r = Math.sqrt(1 - y * y)
    positions.push(r * Math.cos(a) * 1200, y * 1200, r * Math.sin(a) * 1200)
    traits.push(random(), random(), random())
  }
  stars.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  stars.setAttribute('traits', new THREE.Float32BufferAttribute(traits, 3))
  const points = new THREE.Points(
    stars,
    new THREE.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      uniforms: { pixelRatio: { value: 1 }, brightness: { value: 1 } },
      vertexShader: `
      attribute vec3 traits;
      uniform float pixelRatio;
      varying vec3 star;
      varying float large;
      void main() {
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        large=pow(traits.x,36.);
        star=mix(vec3(.51,.7,1.),vec3(1.,.78,.58),traits.y);
        star=mix(star,vec3(1.),traits.z)*(.26+.8*traits.x);
        gl_PointSize=pixelRatio*(1.2+1.6*traits.x+large*11.);
      }
    `,
      fragmentShader: `
      varying vec3 star;
      varying float large;
      uniform float brightness;
      void main() {
        float d=length(gl_PointCoord-.5)*2.;
        float a=exp(-d*d*(4.+large*60.))+large*.36*exp(-d*3.);
        gl_FragColor=vec4(star,brightness*a);
      }
    `,
    }),
  )
  points.renderOrder = -2
  sky.add(points)
  return {
    sky,
    update(camera: THREE.Camera, pixelRatio: number, intensity: number) {
      sky.position.copy(camera.position)
      backdrop.material.uniforms.intensity.value = intensity
      points.material.uniforms.brightness.value = 0.34 + 0.66 * intensity
      points.material.uniforms.pixelRatio.value = pixelRatio
    },
  }
}

export function makeBelt() {
  const geo = new THREE.BufferGeometry()
  const random = randomSequence(42)
  const rocks = [],
    params = []
  for (let j = 0; j < 15_000; j++) {
    const r = 35.5 + (random() + random() + random() - 1.5) * 2.7
    const a = TAU * random()
    const y = (random() + random() - 1) * (0.4 + random() * 1.8)
    rocks.push(r * Math.cos(a), y, r * Math.sin(a))
    const au = 2.7 + (r - 35.5) * 0.18
    params.push(TAU / (365.25 * au ** 1.5), 0.3 + random() ** 4 * 1.45, random())
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rocks, 3))
  geo.setAttribute('params', new THREE.Float32BufferAttribute(params, 3))
  return new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { days: { value: 0 }, scale: { value: 1 }, opacity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float days, scale;
      attribute vec3 params;
      varying float value;
      void main() {
        float t=days*params.x;
        vec3 p=position;
        p.xz=mat2(cos(t),-sin(t),sin(t),cos(t))*position.xz;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float size=scale*params.y/max(1.,-v.z);
        gl_PointSize=clamp(size,1.,3.5);
        value=(.24+.7*params.z)*min(1.,size);
      }
    `,
      fragmentShader: `
      varying float value;
      uniform float opacity;
      void main() {
        vec2 uv=gl_PointCoord-.5;
        float f=1.-smoothstep(.26,.56,length(uv));
        gl_FragColor=vec4(vec3(.79,.74,.67),opacity*value*f);
      }
    `,
    }),
  )
}
