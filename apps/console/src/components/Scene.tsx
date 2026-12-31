// wafi-console - WebGL2 atmospheric backdrop
// Domain-warped fbm shader, pointer parallax, reduced-motion aware.

import { useEffect, useRef, useState } from 'react'

const VERTEX_SHADER = `#version 300 es
precision highp float;
out vec2 vUv;

const vec2 VERTS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);

void main() {
  vec2 p = VERTS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rotation = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p);
    p = rotation * p * 2.02;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.2;
  float t = uTime * 0.045;

  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(
    fbm(p + 2.0 * q + vec2(1.7, 9.2) + 1.2 * t),
    fbm(p + 2.0 * q + vec2(8.3, 2.8) - 0.8 * t)
  );
  float f = fbm(p + 2.5 * r);

  float band = smoothstep(0.25, 0.9, f);
  vec3 deep = vec3(0.010, 0.015, 0.040);
  vec3 cyan = vec3(0.0, 0.85, 0.72);
  vec3 violet = vec3(0.46, 0.20, 0.96);

  vec3 col = mix(deep, cyan * 0.16, band * 0.55);
  col += violet * pow(band, 1.6) * 0.18;

  float ribbon = smoothstep(0.55, 0.95, fbm(p * 1.5 + vec2(t * 2.0, -t * 1.2)));
  col += mix(cyan, violet, uv.x) * ribbon * 0.10;

  vec2 ptr = (uPointer - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.2;
  float d = length(p - ptr);
  col += cyan * exp(-d * d * 1.8) * 0.12;

  vec2 g = abs(fract(uv * vec2(48.0, 27.0)) - 0.5);
  float grid = smoothstep(0.49, 0.5, max(g.x, g.y));
  col += vec3(0.05, 0.12, 0.14) * grid * 0.25;

  float scan = sin(uv.y * uRes.y * 1.2 + uTime * 0.6) * 0.004;
  float grain = (hash(uv * uRes + uTime) - 0.5) * 0.018;
  col += scan + grain;

  float vig = smoothstep(1.15, 0.25, length(uv - 0.5));
  col *= mix(0.55, 1.0, vig);

  fragColor = vec4(max(col, 0.0), 1.0);
}
`

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Unable to allocate shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'unknown shader error'
    gl.deleteShader(shader)
    throw new Error(log)
  }
  return shader
}

export function Scene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power'
    })
    if (!gl) {
      setFailed(true)
      return
    }

    let program: WebGLProgram | null = null
    let vao: WebGLVertexArrayObject | null = null

    try {
      const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
      const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
      program = gl.createProgram()
      if (!program) throw new Error('Unable to allocate program')
      gl.attachShader(program, vertex)
      gl.attachShader(program, fragment)
      gl.linkProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'unknown link error')
      }
      vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
    } catch (error) {
      console.error('Scene shader failed, falling back to CSS backdrop:', error)
      setFailed(true)
      return
    }

    if (!program || !vao) {
      setFailed(true)
      return
    }

    const activeProgram: WebGLProgram = program
    const uRes = gl.getUniformLocation(activeProgram, 'uRes')
    const uTime = gl.getUniformLocation(activeProgram, 'uTime')
    const uPointer = gl.getUniformLocation(activeProgram, 'uPointer')

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointer = { x: 0.5, y: 0.5 }

    const onPointer = (event: PointerEvent) => {
      pointer.x = event.clientX / Math.max(window.innerWidth, 1)
      pointer.y = 1 - event.clientY / Math.max(window.innerHeight, 1)
    }

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.25) * 0.8
      const width = Math.max(1, Math.floor(window.innerWidth * scale))
      const height = Math.max(1, Math.floor(window.innerHeight * scale))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
        if (reducedMotion) render(12)
      }
    }

    let frame = 0
    let last = 0
    const startedAt = performance.now()

    const render = (now: number) => {
      const elapsed = reducedMotion ? 12 : (now - startedAt) / 1000
      gl.useProgram(activeProgram)
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height)
      if (uTime) gl.uniform1f(uTime, elapsed)
      if (uPointer) gl.uniform2f(uPointer, pointer.x, pointer.y)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (now - last < 22) return
      last = now
      render(now)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })

    const start = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }

    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frame)
      else start()
    }

    if (reducedMotion) {
      render(12)
    } else {
      start()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      if (vao) gl.deleteVertexArray(vao)
      if (program) gl.deleteProgram(program)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={`scene-canvas${failed ? ' scene-fallback' : ''}`}
      aria-hidden="true"
    />
  )
}
