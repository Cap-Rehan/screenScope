import { bendScreen, SEGMENTS } from './screenCurve'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LENS_Y, SCREEN_W, SCREEN_BOTTOM } from './state'

export const LENS_Z = 23

// Mutated once per rendered frame by the camera controller, before this pass.
export type ProjectionState = {
  curve: number
  height: number
  widthLit: number
  heightLit: number
  dual: number
  light: number
  colour: THREE.Color
  room: number
  overhead: number
}

const uvVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

// The spill is the distance to a rectangle, so it follows both the corners
// and the long edges instead of drawing a circular spot behind the screen.
const spillFragment = `
  varying vec2 vUv;
  uniform vec3 tint;
  uniform float light;
  uniform vec2 halfSize;
  void main() {
    vec2 outside = max(abs(vUv - .5) * (halfSize * 2. + 12.) - halfSize, 0.);
    float d = length(outside);
    float falloff = .36 * exp(-d * 2.1) + .64 * exp(-d * .65);
    gl_FragColor = vec4(tint, light * falloff * .39);
    #include <colorspace_fragment>
  }
`

// Integrate scattered light along the viewing ray inside the projector volume.
// A small fixed sample count works here because the density is smooth. The
// near and far limits are the walls of the box, even for a camera inside it.
const rayVertex = `
  varying vec3 exitPoint;
  void main() {
    exitPoint = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(exitPoint, 1.);
  }
`
const hazeFragment = `
  varying vec3 exitPoint;
  uniform vec3 tint;
  uniform float light;
  uniform float dual;
  uniform float centre;
  uniform vec2 halfLit;
  uniform vec3 lens;
  float density(vec2 p, vec2 width) {
    vec2 ratio = abs(p) / width;
    float radius = max(ratio.x, ratio.y);
    return (1. - smoothstep(.76, 1.13, radius)) * (1. - .42 * min(1., radius));
  }
  void main() {
    vec3 ray = cameraPosition - exitPoint;
    vec3 direction = normalize(ray);
    vec3 bounds = vec3(12., 9., lens.z * .5);
    vec3 local = exitPoint - vec3(0., bounds.yz);
    vec3 distanceToEdge = (bounds - sign(direction) * local) / max(abs(direction), vec3(.0001));
    float depth = min(length(ray), min(distanceToEdge.x, min(distanceToEdge.y, distanceToEdge.z)));
    // Stagger adjacent rays to break up visible layers near the lens.
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    float total = 0.;
    for (int i = 0; i < 12; i++) {
      vec3 point = exitPoint + direction * (depth * (float(i) + mix(.2, .8, jitter)) / 12.);
      float t = clamp(1. - point.z / lens.z, 0., 1.);
      vec2 axis = mix(lens.xy, vec2(0., centre), t);
      vec2 width = halfLit * t + .16;
      vec2 split = vec2(.95 * dual * (1. - t), 0.);
      float fog = density(point.xy - axis + split, width);
      if (dual > .001) fog += dual * density(point.xy - axis - split, width);
      total += fog * (1. - smoothstep(.79, 1., t)) / (.14 + t);
    }
    float scatter = total * depth / (12. * lens.z * (1. + dual));
    gl_FragColor = vec4(tint, light * min(.4, scatter * .18));
    #include <colorspace_fragment>
  }
`

// Recessed vents, turned metal lens rings and status lamps on a single faceplate.
const panelFragment = `
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - .5) * vec2(1.42, 1.04);
    float r = length(p);
    vec3 body = vec3(.021, .019, .018) * (.6 + vUv.y);
    if (abs(p.x) > .465 && abs(p.x) < .635 && abs(p.y) < .33) {
      body *= .15 + smoothstep(.56, .95, fract(p.y * 26.));
    }
    if (r < .438) {
      float rim = smoothstep(.86, 1., cos(r * 240.));
      body = vec3(.009) + vec3(.24, .17, .11) * rim * (.5 + p.y);
    }
    if (distance(abs(p), vec2(.66, .47)) < .012) body = vec3(.095);
    if (distance(p, vec2(-.55, -.415)) < .017) body = vec3(1., .35, .04);
    gl_FragColor = vec4(body, 1.);
    #include <colorspace_fragment>
  }
`

const flareFragment = `
  varying vec2 vUv;
  uniform float light;
  void main() {
    vec2 p = vUv - .5;
    float halo = exp(-length(p) * 12.);
    float streak = exp(-abs(p.y) * 180. - abs(p.x) * 7.);
    float fade = 1. - smoothstep(.35, .5, length(p));
    gl_FragColor = vec4(1., .73, .36, light * fade * (.8 * halo + .32 * streak));
  }
`

function Projector({ state }: { state: ProjectionState }) {
  const flare = useRef<THREE.ShaderMaterial>(null)
  const lens = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    flare.current!.uniforms.light.value = state.light
    lens.current!.emissiveIntensity = state.light * 1.7
  })
  return (
    <group>
      <mesh position-z={0.68}>
        <boxGeometry args={[1.42, 1.04, 1.15]} />
        <meshStandardMaterial color="#282329" metalness={0.55} roughness={0.46} />
      </mesh>
      <mesh position-z={0.1} rotation-y={Math.PI}>
        <planeGeometry args={[1.42, 1.04]} />
        <shaderMaterial vertexShader={uvVertex} fragmentShader={panelFragment} />
      </mesh>
      <mesh position-z={-0.33} rotation-y={Math.PI} renderOrder={2}>
        <planeGeometry args={[3.8, 3.8]} />
        <shaderMaterial ref={flare} uniforms={{ light: { value: 0 } }} vertexShader={uvVertex}
          fragmentShader={flareFragment} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={0.13}>
        <cylinderGeometry args={[0.32, 0.36, 0.35, 24]} />
        <meshStandardMaterial color="#8d7961" metalness={0.7} roughness={0.24} />
      </mesh>
      <mesh position-z={-0.06}>
        <sphereGeometry args={[0.255, 20, 12]} />
        <meshStandardMaterial ref={lens} color="#171410" emissive="#ffda93" roughness={0.08} />
      </mesh>
    </group>
  )
}

export function Projection({ state }: { state: ProjectionState }) {
  const frame = useRef<THREE.Group>(null)
  const masks = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const glow = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>(null)
  const haze = useRef<THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>>(null)
  const booth = useRef<THREE.Group>(null)
  const primary = useRef<THREE.Group>(null)
  const secondary = useRef<THREE.Group>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const bounce = useRef<THREE.PointLight>(null)
  const uniforms = useMemo(() => ({
    light: { value: 0 }, tint: { value: state.colour }, dual: { value: 0 }, centre: { value: 0 },
    halfSize: { value: new THREE.Vector2() }, halfLit: { value: new THREE.Vector2() },
    lens: { value: new THREE.Vector3(0, LENS_Y, LENS_Z) },
  }), [state])

  useFrame(({ camera }) => {
    const { height, widthLit, heightLit, dual, light, colour, room, overhead } = state
    const y = SCREEN_BOTTOM + height / 2
    frame.current!.position.y = glow.current!.position.y = bounce.current!.position.y = y
    frame.current!.scale.y = height + 0.84
    for (const part of frame.current!.children) {
      if (part instanceof THREE.Mesh) bendScreen(part, state.curve)
    }
    // Velvet shutters track the lit aperture independently of the outer frame.
    const side = SCREEN_W - widthLit > height - heightLit
    const span = (side ? SCREEN_W - widthLit : height - heightLit) / 2
    masks.forEach((ref, index) => {
      const mask = ref.current!
      mask.visible = span > 0.005
      const offset = (index - 0.5) * ((side ? widthLit : heightLit) + span)
      mask.position.set(side ? offset : 0, side ? y : y + offset, 0.01)
      mask.scale.set(side ? span : SCREEN_W, side ? height : span, 1)
      if (mask.visible) bendScreen(mask, state.curve)
    })
    glow.current!.scale.set(SCREEN_W + 12, height + 12, 1)
    uniforms.halfSize.value.set(SCREEN_W / 2, height / 2)
    uniforms.halfLit.value.set(widthLit / 2, heightLit / 2)
    const beam = haze.current!.material.uniforms
    beam.centre.value = y
    beam.light.value = light
    beam.dual.value = dual
    glow.current!.material.uniforms.light.value = light

    // In the pixel close-up the viewer is effectively at the screen surface.
    haze.current!.visible = camera.position.z > 2.5 && light > 0.001
    booth.current!.visible = (room > 0.9 || overhead > 0.1) && camera.position.z < LENS_Z + 1
    primary.current!.position.x = -0.95 * dual
    secondary.current!.position.x = 0.95 * dual
    secondary.current!.visible = dual > 0.01
    secondary.current!.scale.setScalar(dual)
    bounce.current!.color.copy(colour)
    bounce.current!.intensity = 87 * light
    rim.current!.color.copy(colour)
    rim.current!.intensity = 2.3 * light
  })

  return (
    <>
      <ambientLight intensity={0.24} />
      <directionalLight ref={rim} position={[0, 5, -10]} />
      <pointLight ref={bounce} position={[0, 8, 3]} decay={1.6} />
      <mesh ref={glow} position-z={-0.67}>
        <planeGeometry />
        <shaderMaterial uniforms={uniforms} vertexShader={uvVertex} fragmentShader={spillFragment}
          transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {/* Recessed frame, black velvet surround and a thin bronze reveal. */}
      <group ref={frame}>
        <mesh position-z={-0.39}>
          <boxGeometry args={[SCREEN_W + 0.92, 1, 0.32, SEGMENTS]} />
          <meshStandardMaterial color="#836143" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position-z={-0.15} scale-y={0.99}>
          <boxGeometry args={[SCREEN_W + 0.78, 1, 0.26, SEGMENTS]} />
          <meshStandardMaterial color="#100e10" roughness={1} />
        </mesh>
      </group>
      {masks.map((ref, i) => (
        <mesh key={i} ref={ref}>
          <boxGeometry args={[1, 1, 0.012, SEGMENTS]} />
          <meshStandardMaterial color="#0a080b" roughness={1} />
        </mesh>
      ))}
      <mesh ref={haze} position={[0, 9, LENS_Z / 2]} renderOrder={-1}>
        <boxGeometry args={[24, 18, LENS_Z]} />
        <shaderMaterial uniforms={uniforms} vertexShader={rayVertex} fragmentShader={hazeFragment}
          transparent depthWrite={false} depthTest={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <group ref={booth} position={[0, LENS_Y, LENS_Z]}>
        <mesh position-z={1.56}>
          <boxGeometry args={[6.2, 3.2, 0.48]} />
          <meshLambertMaterial color="#100f11" />
        </mesh>
        <mesh position={[0, -0.63, 0.67]}>
          <boxGeometry args={[4.3, 0.17, 1.45]} />
          <meshLambertMaterial color="#38291e" />
        </mesh>
        <group ref={primary}><Projector state={state} /></group>
        <group ref={secondary}><Projector state={state} /></group>
      </group>
    </>
  )
}
