// wafi-console - Interactive threat surface
// WebGL2 hemisphere point cloud with great-circle traffic arcs.

import { useEffect, useRef } from 'react'

const COMMON = `
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uRes;

vec3 warp(vec3 p) {
  float rot = uTime * 0.16 + uPointer.x * 0.9;
  float c = cos(rot);
  float s = sin(rot);
  p.xz = mat2(c, -s, s, c) * p.xz;
  float tilt = -0.36 + uPointer.y * 0.22;
  float ct = cos(tilt);
  float st = sin(tilt);
  p.yz = mat2(ct, -st, st, ct) * p.yz;
  return p;
}

vec2 projectPoint(vec3 p, out float persp) {
  vec3 q = warp(p);
  persp = 2.5 / (2.5 + q.z);
  float aspect = uRes.x / uRes.y;
  float scale = min(1.55, 0.9 * aspect);
  return vec2(q.x * persp / aspect, (q.y - 0.35) * persp) * scale;
}
`

const POINT_VERT = `#version 300 es
precision highp float;
${COMMON}
in vec3 aPos;
in float aSeed;
out float vSeed;
out float vScan;
out float vHeight;
out float vDepth;

void main() {
  float persp;
  vec2 ndc = projectPoint(aPos, persp);
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = (1.9 + 3.1 * aSeed) * persp * (uRes.y / 290.0);
  vSeed = aSeed;
  vHeight = aPos.y;
  vDepth = persp;
  float scan = fract(uTime * 0.07);
  float band = exp(-pow((aPos.y - scan) * 16.0, 2.0));
  vScan = 0.42 + band * 0.95;
}
`

const POINT_FRAG = `#version 300 es
precision highp float;
in float vSeed;
in float vScan;
in float vHeight;
in float vDepth;
out vec4 fragColor;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  if (r > 0.5) discard;
  float alpha = smoothstep(0.5, 0.05, r) * vScan * mix(0.5, 1.0, vDepth);
  vec3 color = mix(vec3(0.0, 0.94, 0.84), vec3(0.62, 0.4, 1.0), vSeed * 0.55 + vHeight * 0.45);
  fragColor = vec4(color, alpha);
}
`

const LINE_VERT = `#version 300 es
precision highp float;
${COMMON}
in vec3 aPos;
in float aKind;
in float aT;
in float aOffset;
out float vKind;
out float vT;
out float vOffset;

void main() {
  float persp;
  vec2 ndc = projectPoint(aPos, persp);
  gl_Position = vec4(ndc, 0.0, 1.0);
  vKind = aKind;
  vT = aT;
  vOffset = aOffset;
}
`

const LINE_FRAG = `#version 300 es
precision highp float;
uniform float uTime;
in float vKind;
in float vT;
in float vOffset;
out vec4 fragColor;

void main() {
  float alpha = 0.2;
  vec3 color = mix(vec3(0.0, 0.85, 0.78), vec3(0.5, 0.35, 1.0), 0.2);

  if (vKind > 2.5) {
    float center = fract(uTime * 0.16);
    float d = abs(vT - center);
    d = min(d, 1.0 - d);
    alpha = 0.1 + exp(-pow(d * 14.0, 2.0)) * 0.9;
    color = vec3(0.0, 0.95, 0.86);
  } else if (vKind > 1.5) {
    alpha = 0.5;
    color = vec3(0.0, 0.9, 0.82);
  } else if (vKind > 0.5) {
    float center = fract(uTime * 0.11 + vOffset);
    float d = abs(vT - center);
    d = min(d, 1.0 - d);
    float pulse = exp(-pow(d * 16.0, 2.0));
    alpha = 0.07 + pulse * 0.9;
    color = mix(vec3(0.0, 0.9, 0.82), vec3(0.68, 0.4, 1.0), vOffset);
  }

  fragColor = vec4(color, alpha);
}
`

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('shader allocation failed')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'shader compile error'
    gl.deleteShader(shader)
    throw new Error(log)
  }
  return shader
}

function program(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const p = gl.createProgram()
  if (!p) throw new Error('program allocation failed')
  const vs = compile(gl, gl.VERTEX_SHADER, vert)
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag)
  gl.attachShader(p, vs)
  gl.attachShader(p, fs)
  gl.linkProgram(p)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) ?? 'program link error'
    gl.deleteProgram(p)
    throw new Error(log)
  }
  return p
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomDomePoint(random: () => number): [number, number, number] {
  const y = 0.08 + random() * 0.84
  const angle = random() * Math.PI * 2
  const radius = Math.sqrt(1 - y * y)
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
}

function slerp(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  const theta = Math.acos(dot)
  if (theta < 1e-4) return a
  const s1 = Math.sin((1 - t) * theta) / Math.sin(theta)
  const s2 = Math.sin(t * theta) / Math.sin(theta)
  const x = a[0] * s1 + b[0] * s2
  const y = a[1] * s1 + b[1] * s2
  const z = a[2] * s1 + b[2] * s2
  const len = Math.hypot(x, y, z) || 1
  return [x / len, y / len, z / len]
}

const POINT_COUNT = 2400
const ARC_COUNT = 12

export function ThreatSurface() {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      depth: false,
      premultipliedAlpha: false,
      powerPreference: 'low-power'
    })
    if (!gl) return

    let pointProgram: WebGLProgram
    let lineProgram: WebGLProgram
    try {
      pointProgram = program(gl, POINT_VERT, POINT_FRAG)
      lineProgram = program(gl, LINE_VERT, LINE_FRAG)
    } catch (error) {
      console.error('ThreatSurface shader failed:', error)
      return
    }

    const random = mulberry32(2027)

    // Points on the upper hemisphere.
    const pointData = new Float32Array(POINT_COUNT * 4)
    for (let i = 0; i < POINT_COUNT; i++) {
      const y = 1 - ((i + 0.5) / POINT_COUNT) * 0.97
      const radius = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = i * 2.399963229728653
      pointData[i * 4] = Math.cos(theta) * radius
      pointData[i * 4 + 1] = y
      pointData[i * 4 + 2] = Math.sin(theta) * radius
      pointData[i * 4 + 3] = random()
    }

    // Grid: latitude rings and meridians.
    const lineData: number[] = []
    const pushVertex = (x: number, y: number, z: number, kind: number, t: number, offset: number) => {
      lineData.push(x, y, z, kind, t, offset)
    }

    const rings = [0, 0.22, 0.45, 0.68, 0.88]
    for (const y of rings) {
      const radius = Math.sqrt(Math.max(0, 1 - y * y))
      const kind = y === 0 ? 2 : 0
      const segments = 128
      for (let s = 0; s < segments; s++) {
        const a0 = (s / segments) * Math.PI * 2
        const a1 = ((s + 1) / segments) * Math.PI * 2
        pushVertex(Math.cos(a0) * radius, y, Math.sin(a0) * radius, kind, 0, 0)
        pushVertex(Math.cos(a1) * radius, y, Math.sin(a1) * radius, kind, 0, 0)
      }
    }

    const meridians = 16
    for (let m = 0; m < meridians; m++) {
      const angle = (m / meridians) * Math.PI * 2
      const kind = m === 0 ? 3 : 0
      const segments = 24
      for (let s = 0; s < segments; s++) {
        const y0 = (s / segments) * 0.96
        const y1 = ((s + 1) / segments) * 0.96
        const r0 = Math.sqrt(Math.max(0, 1 - y0 * y0))
        const r1 = Math.sqrt(Math.max(0, 1 - y1 * y1))
        const t0 = s / segments
        const t1 = (s + 1) / segments
        pushVertex(Math.cos(angle) * r0, y0, Math.sin(angle) * r0, kind, t0, 0)
        pushVertex(Math.cos(angle) * r1, y1, Math.sin(angle) * r1, kind, t1, 0)
      }
    }

    const gridVertexCount = lineData.length / 6
    const arcRanges: Array<{ start: number; count: number }> = []

    for (let a = 0; a < ARC_COUNT; a++) {
      const from = randomDomePoint(random)
      const to = randomDomePoint(random)
      const offset = random()
      const segments = 56
      const start = lineData.length / 6
      for (let s = 0; s <= segments; s++) {
        const t = s / segments
        const p = slerp(from, to, t)
        const radius = 1.015
        pushVertex(p[0] * radius, p[1] * radius, p[2] * radius, 1, t, offset)
      }
      arcRanges.push({ start, count: segments + 1 })
    }

    const pointVao = gl.createVertexArray()
    const pointBuffer = gl.createBuffer()
    gl.bindVertexArray(pointVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, pointData, gl.STATIC_DRAW)
    const pointPos = gl.getAttribLocation(pointProgram, 'aPos')
    const pointSeed = gl.getAttribLocation(pointProgram, 'aSeed')
    gl.enableVertexAttribArray(pointPos)
    gl.vertexAttribPointer(pointPos, 3, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(pointSeed)
    gl.vertexAttribPointer(pointSeed, 1, gl.FLOAT, false, 16, 12)

    const lineVao = gl.createVertexArray()
    const lineBuffer = gl.createBuffer()
    const lineArray = new Float32Array(lineData)
    gl.bindVertexArray(lineVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, lineArray, gl.STATIC_DRAW)
    const linePos = gl.getAttribLocation(lineProgram, 'aPos')
    const lineKind = gl.getAttribLocation(lineProgram, 'aKind')
    const lineT = gl.getAttribLocation(lineProgram, 'aT')
    const lineOffset = gl.getAttribLocation(lineProgram, 'aOffset')
    const stride = 6 * 4
    gl.enableVertexAttribArray(linePos)
    gl.vertexAttribPointer(linePos, 3, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(lineKind)
    gl.vertexAttribPointer(lineKind, 1, gl.FLOAT, false, stride, 12)
    gl.enableVertexAttribArray(lineT)
    gl.vertexAttribPointer(lineT, 1, gl.FLOAT, false, stride, 16)
    gl.enableVertexAttribArray(lineOffset)
    gl.vertexAttribPointer(lineOffset, 1, gl.FLOAT, false, stride, 20)

    gl.bindVertexArray(null)

    const uniforms = (p: WebGLProgram) => ({
      res: gl.getUniformLocation(p, 'uRes'),
      time: gl.getUniformLocation(p, 'uTime'),
      pointer: gl.getUniformLocation(p, 'uPointer')
    })
    const pointUniforms = uniforms(pointProgram)
    const lineUniforms = uniforms(lineProgram)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointer = { x: 0.5, y: 0.5 }
    const target = { x: 0.5, y: 0.5 }

    const onPointer = (event: PointerEvent) => {
      const rect = wrap.getBoundingClientRect()
      target.x = (event.clientX - rect.left) / Math.max(rect.width, 1)
      target.y = 1 - (event.clientY - rect.top) / Math.max(rect.height, 1)
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.floor(wrap.clientWidth * dpr))
      const height = Math.max(1, Math.floor(wrap.clientHeight * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
        if (reducedMotion) render(8)
      }
    }

    const observer = new ResizeObserver(resize)
    observer.observe(wrap)
    wrap.addEventListener('pointermove', onPointer, { passive: true })

    let frame = 0
    let last = 0
    const startedAt = performance.now()

    const render = (now: number) => {
      pointer.x += (target.x - pointer.x) * 0.06
      pointer.y += (target.y - pointer.y) * 0.06

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.CULL_FACE)

      const elapsed = reducedMotion ? 8 : (now - startedAt) / 1000

      gl.useProgram(lineProgram)
      if (lineUniforms.res) gl.uniform2f(lineUniforms.res, canvas.width, canvas.height)
      if (lineUniforms.time) gl.uniform1f(lineUniforms.time, elapsed)
      if (lineUniforms.pointer) gl.uniform2f(lineUniforms.pointer, pointer.x, pointer.y)
      gl.bindVertexArray(lineVao)
      gl.drawArrays(gl.LINES, 0, gridVertexCount)
      for (const arc of arcRanges) {
        gl.drawArrays(gl.LINE_STRIP, arc.start, arc.count)
      }

      gl.useProgram(pointProgram)
      if (pointUniforms.res) gl.uniform2f(pointUniforms.res, canvas.width, canvas.height)
      if (pointUniforms.time) gl.uniform1f(pointUniforms.time, elapsed)
      if (pointUniforms.pointer) gl.uniform2f(pointUniforms.pointer, pointer.x, pointer.y)
      gl.bindVertexArray(pointVao)
      gl.drawArrays(gl.POINTS, 0, POINT_COUNT)

      gl.bindVertexArray(null)
    }

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (now - last < 22) return
      last = now
      render(now)
    }

    resize()
    if (reducedMotion) render(8)
    else frame = requestAnimationFrame(draw)

    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frame)
      else if (!reducedMotion) {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      wrap.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      gl.deleteBuffer(pointBuffer)
      gl.deleteBuffer(lineBuffer)
      gl.deleteVertexArray(pointVao)
      gl.deleteVertexArray(lineVao)
      gl.deleteProgram(pointProgram)
      gl.deleteProgram(lineProgram)
    }
  }, [])

  return (
    <div className="threat-surface" ref={wrapRef}>
      <canvas ref={canvasRef} className="threat-canvas" aria-hidden="true" />
      <div className="threat-hud" aria-hidden="true">
        <span className="hud-corner tl" />
        <span className="hud-corner tr" />
        <span className="hud-corner bl" />
        <span className="hud-corner br" />
        <span className="hud-label hud-tl">SECTOR 07 · SCAN ACTIVE</span>
        <span className="hud-label hud-tr">NODES 2.4K</span>
        <span className="hud-label hud-bl">LAT 48.85 · LON 2.35</span>
        <span className="hud-label hud-br">IRON DOME</span>
      </div>
    </div>
  )
}
