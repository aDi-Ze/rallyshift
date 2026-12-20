import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing'
import { Impact } from './impact'
import { NormalPass, SSAOEffect, DepthOfFieldEffect, SMAAEffect } from 'postprocessing'
import { lacquer } from './lacquer'
import type { Pose } from '../shared/pose'

function texture(draw: (c: CanvasRenderingContext2D) => void, n = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  draw(canvas.getContext('2d')!)
  return new T.CanvasTexture(canvas)
}
function material(color: number, roughness = 0.6) {
  return new T.MeshStandardMaterial({ color, roughness })
}
function mesh(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m)
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
function box(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return mesh(parent, new T.BoxGeometry(w, h, d), m, x, y, z)
}
function paddle(scene: T.Scene, near: boolean, neon: boolean) {
  const group = new T.Group()
  scene.add(group)
  const wood = material(0xe6b77b)
  const rubberGrain = texture((c) => {
    const light = c.createRadialGradient(64, 18, 0, 134, 140, 185)
    light.addColorStop(0, '#ffffff')
    light.addColorStop(0.65, '#dfddde')
    light.addColorStop(1, '#b5b3b3')
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 42000; i++) {
      c.fillStyle = i % 2 ? '#2000041a' : '#ffffff10'
      c.fillRect(Math.random() * 256, Math.random() * 256, 1, 1)
    }
  })
  rubberGrain.colorSpace = T.SRGBColorSpace
  const pores = texture((c) => {
    c.fillStyle = '#777'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 4)
      for (let j = 0; j < 256; j += 4) {
        c.fillStyle = '#999'
        c.fillRect(i, j, 2, 2)
      }
  })
  for (const s of [-1, 0, 1]) {
    const rubber = material(neon ? 0x007fa8 : s > 0 ? 0xe50b20 : 0x101116, 0.54)
    rubber.map = rubberGrain
    rubber.bumpMap = pores
    rubber.bumpScale = 0.0025
    rubber.roughness = 0.68
    if (neon) rubber.emissive.set(0x00547e)
    const disc = mesh(
      group,
      new T.CylinderGeometry(0.103, 0.103, s ? 0.004 : 0.009, 80).rotateX(Math.PI / 2),
      s ? rubber : wood,
      0,
      0,
      s * 0.0065,
    )
    const attr = disc.geometry.attributes.position
    for (let j = 0; j < attr.count; j++) attr.setY(j, Math.max(attr.getY(j), -0.091))
    disc.scale.y = 1.09
    disc.castShadow = true
  }
  const rim = mesh(
    group,
    new T.TorusGeometry(0.103, 0.002, 8, 80),
    neon ? new T.MeshBasicMaterial({ color: new T.Color(0, 3, 5) }) : wood,
  )
  rim.scale.y = 1.09
  rim.visible = neon
  const handle = mesh(group, new RoundedBoxGeometry(0.045, 0.163, 0.035, 4, 0.009), wood, 0, -0.157)
  handle.castShadow = true
  const vertices = handle.geometry.attributes.position
  for (let j = 0; j < vertices.count; j++)
    vertices.setX(j, vertices.getX(j) * (0.86 + 0.35 * (vertices.getY(j) / 0.081) ** 2))
  box(group, material(0x293a4a), 0, -0.156, 0.0175, 0.014, 0.146, 0.001)
  const grain = texture((c) => {
    c.fillStyle = '#d99a59'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 250; i++) {
      c.strokeStyle = 'rgba(66,25,6,' + Math.random() * 0.25 + ')'
      c.beginPath()
      c.moveTo(i, 0)
      c.quadraticCurveTo(i - 7, 132, i + 3, 256)
      c.stroke()
    }
    c.fillStyle = '#57251b'
    c.fillRect(35, 0, 34, 256)
    c.fillRect(187, 0, 34, 256)
  })
  grain.colorSpace = T.SRGBColorSpace
  wood.color.set(0xffffff)
  wood.map = grain
  box(group, material(0xa9371d), 0, -0.222, 0.0182, 0.012, 0.012, 0.001)
  if (near) {
    // Reserve foreground depth for the grip even at the bottom of the reach zone.
    group.traverse((o) => {
      if (o instanceof T.Mesh)
        o.material.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n gl_Position.z -= .028 * gl_Position.w;',
          )
        }
    })
  }
  return group
}

export class Court {
  // Post-processing renders into its own targets, so default-framebuffer MSAA/stencil/depth are wasted work.
  renderer = new T.WebGLRenderer({
    antialias: false,
    stencil: false,
    depth: false,
    powerPreference: 'high-performance',
  })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(58, 1, 0.025, 32)
  composer = new EffectComposer(this.renderer, { frameBufferType: T.HalfFloatType })
  near: T.Group
  far: T.Group
  ball: T.Mesh
  shadow: T.Mesh
  net: T.Mesh
  fx = new Impact(this.scene)
  ghosts: T.Mesh[] = []
  floor: T.Mesh<T.BufferGeometry, T.Material>
  hall?: T.Texture
  quality: number
  /** Dynamic resolution scale (0.6–1), adjusted by frame time with hysteresis. */
  scale = 1
  private slow = 0
  private fast = 0
  private target = new T.Vector3()
  private replayBg = new T.Color(0x111a29)
  constructor(neon = false, quality = 1) {
    this.quality = quality
    const { renderer: r, scene: s, camera, composer } = this
    document.body.prepend(r.domElement)
    r.shadowMap.enabled = quality > 0
    r.shadowMap.type = T.PCFShadowMap
    s.background = new T.Color(0x081423)
    s.fog = new T.FogExp2(0x071225, 0.17)
    const pm = new T.PMREMGenerator(r),
      room = new RoomEnvironment()
    s.environment = pm.fromScene(room, 0.03).texture
    s.environmentIntensity = neon ? 0.58 : 0.34
    room.dispose()
    pm.dispose()
    const light = new T.SpotLight(0xfff6ec, 35, 10, 0.94, 0.75)
    light.position.set(-1.3, 3.6, 1.4)
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    light.shadow.bias = -0.0002
    light.shadow.radius = 3
    s.add(light, light.target)
    const fill = new T.PointLight(0xcee3ff, 11, 7)
    fill.position.set(2, 2, -2)
    s.add(fill)
    const steel = material(0x152739),
      wall = material(0x101c2d)
    const strip = new T.MeshBasicMaterial({ color: new T.Color(0.15, 1.4, 2) })
    this.floor = box(s, neon ? wall : material(0x942735), 0, -0.8, 0, 16, 0.08, 16)
    this.floor.receiveShadow = true
    if (!neon) {
      this.hall = new T.TextureLoader().load('/hall.png')
      this.hall.colorSpace = T.SRGBColorSpace
      s.background = this.hall
      this.floor.material = new T.ShadowMaterial({ opacity: 0.42 })
      s.fog = null
    }
    if (neon) {
      for (let i = -12; i <= 12; i++) {
        box(s, wall, i * 0.54, 1.25, -5, 0.51, 4, 0.1)
        box(s, steel, i * 0.54, 1.25, -4.94, 0.015, 4, 0.05)
        box(s, strip, i * 0.54, 1.72, -4.88, 0.39, 0.021, 0.03)
        box(s, steel, i * 0.54, -0.29, -3.8, 0.52, 0.94, 0.1)
        box(s, strip, i * 0.54, 0.17, -3.75, 0.51, 0.009, 0.01)
      }
      for (const side of [-1, 1]) {
        for (let i = -4; i <= 3; i++) {
          box(s, steel, side * 3, -0.3, i, 0.12, 0.93, 0.97)
          box(s, strip, side * 3, 0.16, i, 0.13, 0.014, 0.97)
          box(s, wall, side * 4, 1, i, 0.1, 4, 0.97)
          box(s, strip, side * 3.92, 1.32, i, 0.04, 1.75, 0.024)
        }
      }
    }
    for (const side of [-1, 1]) {
      box(s, steel, side * 0.65, -0.55, 0, 0.035, 0.046, 2.4)
      for (const end of [-1, 1]) box(s, steel, side * 0.65, -0.4, end * 1.19, 0.064, 0.77, 0.065)
    }
    const top = new T.MeshPhysicalMaterial({
      color: neon ? 0x03437b : 0x055441,
      roughness: 0.49,
      clearcoat: 0.24,
      clearcoatRoughness: 0.41,
    })
    const fleck = texture((c) => {
      const pixels = c.createImageData(512, 512)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const v = 210 + Math.random() * 45
        pixels.data.set([v, v, v, 255], i)
      }
      c.putImageData(pixels, 0, 0)
    }, 512)
    fleck.wrapS = fleck.wrapT = T.RepeatWrapping
    fleck.repeat.set(2, 4)
    fleck.anisotropy = 8
    top.map = fleck
    top.bumpMap = fleck
    top.bumpScale = 0.001
    box(s, steel, 0, -0.058, 0, 1.53, 0.08, 2.74)
    box(s, top, 0, -0.01, 0, 1.525, 0.02, 2.74).receiveShadow = true
    const white = neon ? strip : material(0xf7fffc)
    for (const dir of [-1, 1]) {
      box(s, white, 0.7525 * dir, 0.0005, 0, 0.02, 0.001, 2.74)
      box(s, white, 0, 0.0005, 1.36 * dir, 1.525, 0.001, 0.02)
      box(s, steel, 0.874 * dir, 0.04, 0, 0.025, 0.25, 0.03)
      box(s, white, 0.874 * dir, 0.164, 0, 0.026, 0.006, 0.031)
      box(s, steel, 0.82 * dir, -0.055, 0, 0.14, 0.024, 0.028)
    }
    box(s, white, 0, 0.0005, 0, 0.004, 0.001, 2.74)
    if (neon) {
      const grid = texture((c) => {
        c.fillStyle = 'black'
        c.fillRect(0, 0, 256, 256)
        c.fillStyle = '#00829c'
        c.fillRect(0, 0, 5, 256)
        c.fillRect(0, 0, 256, 5)
      })
      grid.wrapS = grid.wrapT = T.RepeatWrapping
      grid.repeat.set(16, 28)
      grid.anisotropy = 8
      top.emissive.set(0x7adbff)
      top.emissiveMap = grid
    }
    const alpha = texture((c) => {
      c.fillStyle = 'white'
      c.fillRect(0, 0, 3, 32)
      c.fillRect(0, 0, 32, 3)
    }, 32)
    alpha.wrapS = alpha.wrapT = T.RepeatWrapping
    alpha.repeat.set(140, 12)
    this.net = mesh(
      s,
      new T.PlaneGeometry(1.746, 0.1525, 50, 6),
      new T.MeshBasicMaterial({
        color: neon ? 0x49eeff : 0x08101a,
        alphaMap: alpha,
        alphaTest: 0.06,
        transparent: true,
        side: T.DoubleSide,
      }),
      0,
      0.07625,
    )
    box(s, white, 0, 0.152, 0, 1.746, 0.012, 0.003)
    this.near = paddle(s, true, neon)
    this.far = paddle(s, false, neon)
    for (let j = 0; j < 3; j++) {
      const ghost = mesh(
        s,
        new T.CircleGeometry(0.103, 48),
        new T.MeshBasicMaterial({
          color: neon ? 0x46e6ff : 0xb9141c,
          transparent: true,
          depthWrite: false,
        }),
      )
      this.ghosts.push(ghost)
    }
    this.ball = mesh(
      s,
      new T.SphereGeometry(0.02, 32, 24),
      new T.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0x858585, roughness: 0.3, sheen: 0.5 }),
    )
    const shadow = texture((c) => {
      const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
      g.addColorStop(0, 'black')
      g.addColorStop(1, 'transparent')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
    })
    this.shadow = mesh(
      s,
      new T.PlaneGeometry(0.15, 0.15),
      new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    )
    this.shadow.rotation.x = -Math.PI / 2
    composer.addPass(new RenderPass(s, camera))
    if (quality === 2) {
      const normals = new NormalPass(s, camera, { resolutionScale: 0.5 })
      composer.addPass(normals)
      composer.addPass(new EffectPass(camera, lacquer(camera)))
      composer.addPass(
        new EffectPass(
          camera,
          new SSAOEffect(camera, normals.texture, {
            samples: 7,
            rings: 3,
            resolutionScale: 0.5,
            radius: 0.12,
            intensity: 1.2,
          }),
        ),
      )
      composer.addPass(
        new EffectPass(
          camera,
          new DepthOfFieldEffect(camera, { focusDistance: 1.9, focusRange: 4, bokehScale: 0.7 }),
        ),
      )
    }
    // Bloom, SMAA, tone mapping and vignette share one fullscreen pass (was two).
    const finish = [
      new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
      new VignetteEffect({ darkness: 0.46 }),
    ]
    composer.addPass(
      quality
        ? new EffectPass(
            camera,
            new BloomEffect({ intensity: neon ? 0.73 : 0.22, luminanceThreshold: 1, mipmapBlur: true }),
            new SMAAEffect(),
            ...finish,
          )
        : new EffectPass(camera, ...finish),
    )
    this.resize()
    window.addEventListener('resize', this.resize)
  }
  resize = () => {
    this.renderer.setPixelRatio(Math.min([0.8, 1, 1.5][this.quality], devicePixelRatio) * this.scale)
    this.composer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  /** Adaptive quality: drop resolution after sustained slow frames, restore after sustained fast ones. */
  adapt(dt: number) {
    if (dt <= 0 || dt > 0.25) return
    if (dt > 0.021) {
      this.slow += dt
      this.fast = 0
    } else if (dt < 0.0145) {
      this.fast += dt
      this.slow = Math.max(0, this.slow - dt)
    }
    if (this.slow > 1.5 && this.scale > 0.6) {
      this.scale = Math.max(0.6, this.scale - 0.15)
      this.slow = 0
      this.resize()
    } else if (this.fast > 4 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1)
      this.fast = 0
      this.resize()
    }
  }
  dispose() {
    window.removeEventListener('resize', this.resize)
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        for (const v of Object.values(o.material)) if (v instanceof T.Texture) v.dispose()
        o.material.dispose()
      }
    })
    this.hall?.dispose()
    this.scene.environment?.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
  draw(a: Pose, b: Pose, ball: number[], replay = false) {
    const [x, y, z] = ball
    const { camera, near, far } = this
    camera.position.set(a.x * 0.22 + Math.max(0, z) * x * 0.06, 0.65, 2.1)
    camera.lookAt(a.x * 0.14, 0.085, 0.32)
    if (this.hall) {
      this.scene.background = replay ? this.replayBg : this.hall
      if (this.floor.material instanceof T.ShadowMaterial === replay) {
        this.floor.material.dispose()
        this.floor.material = replay ? material(0x892539) : new T.ShadowMaterial({ opacity: 0.42 })
      }
    }
    const k = this.fx.kick
    camera.position.x += (Math.random() - 0.5) * 0.022 * k
    camera.position.y += (Math.random() - 0.5) * 0.018 * k
    const fov = 58 + 3 * k
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (replay) {
      camera.position.set(2.55, 1.78, 0.6)
      camera.lookAt(0, 0, 0)
    }
    const target = this.target.set(a.x, a.y, a.z)
    const speed = target.distanceTo(near.position)
    this.ghosts.forEach((m, i) => {
      m.visible = !replay && speed > 0.023 && speed < 0.45
      m.position.copy(near.position).lerp(target, i / 3)
      m.quaternion.copy(near.quaternion)
      ;(m.material as T.MeshBasicMaterial).opacity = 0.04 + 0.043 * i
    })
    near.position.copy(target)
    far.position.set(-b.x, b.y, -b.z)
    near.rotation.set(a.pitch, a.yaw, (a.left ? -0.76 : 0.76) + a.roll, 'YXZ')
    near.scale.x = a.left ? -1 : 1
    far.rotation.set(b.pitch, -b.yaw, -0.72 - b.roll)
    this.ball.position.set(x, y, z)
    this.shadow.visible = Math.abs(x) < 0.76 && Math.abs(z) < 1.37
    this.shadow.position.set(x, 0.002, z)
    this.shadow.scale.setScalar(0.55 + y * 1.65)
    ;(this.shadow.material as T.MeshBasicMaterial).opacity = 0.7 / (1 + 4 * y)
    this.fx.update(this.ball.position, this.net)
    this.composer.render()
  }
}
