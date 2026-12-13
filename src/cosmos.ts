import * as THREE from 'three'
import { randomSequence } from './space.ts'

export type View = 'Solar System' | 'Milky Way' | 'Universe'

// An illustrative barred spiral with a thick center, a thin disk and a
// diffuse halo. The continuous disk and individual stars share a rotation curve.
export function milkyWay() {
  const rng = randomSequence(250)
  function spread() {
    return rng() + rng() + rng() - 1.5
  }
  const geo = new THREE.BufferGeometry()
  const position = [],
    params = []
  for (let i = 0; i < 155000; i++) {
    const core = i < 18000,
      dust = i % 9 === 0
    const r = core ? rng() ** 1.15 * 12 : rng() ** 0.78 * 49 + 4
    const arm = i % 4
    const ripple = Math.sin(r * 0.43 + arm * 2) * 0.048 + Math.sin(r * 0.19 - arm) * 0.15
    const dispersion = rng() < 0.38 ? 3 : 0.33 + Math.max(0, 14 - r) * 0.17
    const a = (arm * Math.PI) / 2 + Math.log(r + 3) * 3.9 + ripple + spread() * (core ? 5 : dispersion)
    const z = spread() * (core ? 5 : rng() < 0.12 ? 8 : 1.7)
    const f = rng() ** 4
    if (core) {
      position.push(r * Math.cos(a), z, r * Math.sin(a) * 0.62)
    } else {
      position.push(r * Math.cos(a), z, r * Math.sin(a))
    }
    const power = core ? 0.45 : (0.75 + 0.23 * Math.sin(r * 0.72 + 3 * arm)) * Math.min(1, r / 12)
    params.push(
      dust ? 14 + rng() * 30 : 0.57 + f * 1.92,
      power * (dust ? 0.056 : 0.28 + f * 0.68) * (1 - (r / 55) ** 3),
      rng(),
    )
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geo.setAttribute('params', new THREE.Float32BufferAttribute(params, 3))
  const cloud = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: { time: { value: 0 }, scale: { value: 1 } },
      vertexShader: `
      attribute vec3 params;
      uniform float time, scale;
      varying vec4 vColor;
      void main() {
        float r=length(position.xz);
        float a=time*6.2831853/230.*26./max(10.,r);
        vec3 p=position;
        p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xz;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float size=params.x*scale/max(8.,-v.z);
        gl_PointSize=clamp(size,1.,160.);
        vec3 base=mix(vec3(1.,.71,.38),vec3(.31,.53,1.),smoothstep(6.,27.,r+params.z*6.));
        if(params.z>.89) base=vec3(1.,.49,.52);
        vColor=vec4(mix(base,vec3(1.),params.z*.58),params.y*min(1.,size));
      }
    `,
      fragmentShader: `
      varying vec4 vColor;
      void main() {
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(vColor.rgb,vColor.a*exp(-17.*dot(d,d)));
      }
    `,
    }),
  )
  return cloud
}

// Galaxies are procedural, spread in three dimensions around cluster centers.
// Each has a distinct angular size, inclination, color and spiral pattern.
export function universe() {
  const rng = randomSequence(151)
  const geo = new THREE.BufferGeometry()
  const positions = [0, 0, 0],
    traits = [1, 0.41, 0.83],
    clusters = [0, 0, 0]
  for (let i = 0; i < 450; i++) {
    const center = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(760)
    if (center.length() < 68) continue
    const count = 5 + rng() ** 2 * 85
    for (let j = 0; j < count; j++) {
      const d = rng() ** 2 * 96 + 10
      const p = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(d).add(center)
      positions.push(p.x, p.y, p.z)
      clusters.push(center.x, center.y, center.z)
      traits.push(0.025 + rng() ** 8 * 0.46, rng(), rng())
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('traits', new THREE.Float32BufferAttribute(traits, 3))
  geo.setAttribute('cluster', new THREE.Float32BufferAttribute(clusters, 3))
  return new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: { time: { value: 0 }, scale: { value: 1 } },
      vertexShader: `
      attribute vec3 traits, cluster;
      uniform float scale, time;
      varying vec4 galaxy;
      void main() {
        // Local approximation to Hubble expansion, ~70 km/s/Mpc in inverse Myr.
        // Only the separation of clusters expands, leaving each cluster bound.
        float expansion=exp(clamp(time*.0000716,-.65,.65));
        vec4 p=modelViewMatrix*vec4(position+cluster*(expansion-1.),1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(traits.x*scale/max(18.,-p.z),1.,384.);
        galaxy=vec4(traits.yz, smoothstep(0.,.08,traits.x)*min(1.,395./(-p.z)),traits.x);
      }
    `,
      fragmentShader: `
      uniform float time;
      varying vec4 galaxy;
      void main() {
        float a=galaxy.x*6.28;
        vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(gl_PointCoord-.5)*2.;
        p.y/=.2+.8*galaxy.y;
        float r=length(p);
        if(r>1.) discard;
        float count=2.+floor(galaxy.x*3.);
        float spin=(.012+.04*galaxy.x)*sign(galaxy.y-.4);
        float arm=(atan(p.y,p.x)-time*spin)*count+log(.11+r)*(6.+galaxy.x*8.);
        float speckle=fract(sin(dot(floor(p*115.),vec2(31.2,57.8)))*4571.);
        float spiral=smoothstep(.23,.4,fract(galaxy.w*6.+galaxy.x+.15));
        float disc=exp(-r*3.3)*(1.+spiral*.69*cos(arm))*(.72+speckle*.8);
        vec3 tint=mix(vec3(1.,.54,.32),vec3(.28,.58,1.),galaxy.y*spiral);
        vec3 light=vec3(1.,.82,.63)*exp(-r*11.)*2.45+disc*tint;
        gl_FragColor=vec4(light,galaxy.z*(1.-smoothstep(.66,1.,r)));
      }
    `,
    }),
  )
}
