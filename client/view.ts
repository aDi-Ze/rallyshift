import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
} from "postprocessing";
export function court(el: HTMLElement, neon = false, quality = "Medium") {
  const r = new T.WebGLRenderer({ antialias: true }),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.025, 32);
  el.append(r.domElement);
  r.shadowMap.enabled = quality != "Low";
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.setPixelRatio(
    Math.min(
      devicePixelRatio,
      quality == "High" ? 2 : quality == "Low" ? 0.8 : 1.25,
    ),
  );
  const env = new RoomEnvironment(),
    gen = new T.PMREMGenerator(r),
    map = gen.fromScene(env);
  scene.environment = map.texture;
  scene.environmentIntensity = 0.38;
  env.dispose();
  gen.dispose();
  scene.background = new T.Color(0x071125);
  scene.fog = new T.FogExp2(0x071125, 0.125);
  const mat = (color: number) => new T.MeshStandardMaterial({ color }),
    glow = (color: number) => new T.MeshBasicMaterial({ color }),
    dark = mat(0x131d32),
    line = glow(neon ? 0x12ffff : 0xfaffff),
    steel = mat(0x37485e);
  function mesh(
    g: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
    p: T.Object3D = scene,
  ) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  const box = (
    w: number,
    h: number,
    d: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    p?: T.Object3D,
  ) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z, p);
  box(16, 0.05, 18, dark, 0, -0.79, 0).receiveShadow = true;
  for (let i = -6; i <= 6; i++) {
    box(0.96, 5, 0.1, mat(i % 2 ? 0x17233b : 0x0d1b30), i, 1.7, -6);
    box(0.91, 0.035, 0.15, glow(neon ? 0xff30eb : 0x66caff), i, 0.25, -5.92);
    if (i % 2 === 0)
      for (let j = -2; j <= 2; j++)
        box(0.16, 0.03, 1.6, line, i + j * 0.2, 2.5, -5);
  }
  const key = new T.DirectionalLight(0xffffff, 2.4);
  key.position.set(-1, 4, -2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.003;
  scene.add(key);
  const rim = new T.PointLight(0x6ceaff, 6);
  rim.position.set(1, 1, -2);
  scene.add(rim, new T.HemisphereLight(0xddeeff, 0x8299bb, 1));
  box(
    1.525,
    0.055,
    2.74,
    new T.MeshPhysicalMaterial({
      color: neon ? 0x142273 : 0x07694d,
      roughness: 0.42,
      clearcoat: 0.34,
    }),
    0,
    -0.0275,
    0,
  ).receiveShadow = true;
  for (const i of [-1, 1]) {
    box(0.018, 0.002, 2.74, line, i * 0.753, 0, 0);
    box(1.525, 0.002, 0.018, line, 0, 0, i * 1.361);
    box(0.022, 0.194, 0.022, dark, i * 0.817, 0.065, 0);
    box(0.09, 0.018, 0.03, steel, i * 0.79, -0.026, 0);
    for (const j of [-1, 1])
      box(0.06, 0.73, 0.06, steel, i * 0.61, -0.4, j * 1.18);
  }
  box(0.004, 0.002, 2.74, line, 0, 0, 0);
  box(1.64, 0.006, 0.006, line, 0, 0.151, 0);
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#091325";
  ctx.fillRect(0, 0, 32, 5);
  ctx.fillRect(0, 0, 5, 32);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(128, 12);
  const net = mesh(
    new T.PlaneGeometry(1.64, 0.15, 32, 6),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: T.DoubleSide,
    }),
    0,
    0.075,
  );
  const ball = mesh(
    new T.SphereGeometry(0.02, 32, 20),
    new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x666666 }),
    0,
    0.18,
    0.99,
  );
  const shadow = mesh(
    new T.CircleGeometry(0.03, 32),
    new T.MeshBasicMaterial({ color: 0, transparent: true }),
    0,
    0.003,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  const grain = new T.DataTexture(
    Uint8Array.from({ length: 128 * 128 }, () =>
      Math.floor(Math.random() * 255),
    ),
    128,
    128,
    T.RedFormat,
  );
  grain.needsUpdate = true;
  const rubber = (color: number) =>
    new T.MeshStandardMaterial({
      color,
      roughness: 0.68,
      bumpMap: grain,
      bumpScale: 0.00024,
    });
  function bat(z: number) {
    const p = new T.Group();
    scene.add(p);
    p.position.set(0.1, 0.16, z);
    for (const i of [-1, 0, 1]) {
      const face = mesh(
        new T.CylinderGeometry(0.092, 0.092, 0.006, 64),
        i ? rubber(i == 1 ? 0xe01422 : 0x121218) : mat(0xd1985d),
        0,
        0,
        i * 0.006,
        p,
      );
      face.rotation.x = Math.PI / 2;
      face.scale.z = 1.1;
      face.castShadow = true;
    }
    box(0.036, 0.139, 0.029, mat(0xc08a51), 0, -0.131, 0, p);
    box(0.018, 0.135, 0.031, dark, 0, -0.131, 0, p);
    return p;
  }
  const bats = [bat(1.27), bat(-1.27)];
  bats[0].rotation.z = 0.45;
  const composer = new EffectComposer(r);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(
    new EffectPass(
      cam,
      new BloomEffect({
        intensity: neon ? 0.95 : 0.22,
        luminanceThreshold: 0.78,
        mipmapBlur: true,
      }),
      new VignetteEffect({ darkness: 0.45 }),
    ),
  );
  function size() {
    cam.aspect = el.clientWidth / el.clientHeight;
    cam.updateProjectionMatrix();
    composer.setSize(el.clientWidth, el.clientHeight);
  }
  size();
  window.addEventListener("resize", size);
  const after = Array.from({ length: 3 }, (_, i) =>
    mesh(
      new T.CircleGeometry(0.104, 48),
      new T.MeshBasicMaterial({
        color: 0xf32638,
        transparent: true,
        opacity: 0.15 - i * 0.04,
        depthWrite: false,
      }),
      0,
      -2,
      0,
    ),
  );
  const trail = Array.from({ length: 10 }, (_, j) =>
    mesh(
      new T.SphereGeometry(0.019 - j * 0.0015, 10, 8),
      new T.MeshBasicMaterial({
        color: 0xbbeeff,
        transparent: true,
        opacity: 0.34 - j * 0.031,
      }),
      0,
      -2,
      0,
    ),
  );
  const sparks = Array.from({ length: 14 }, () =>
    mesh(new T.SphereGeometry(0.0035, 6, 5), line, 0, -3, 0),
  );
  let flash = 0,
    kick = 0,
    ripple = 0;
  function fx(name: string) {
    if (name == "net") ripple = 1;
    if (name == "smash") kick = 1;
    if (["serve", "hit", "smash"].includes(name)) {
      flash = 1;
      for (const s of sparks) s.position.copy(ball.position);
    }
  }
  function draw(replay = false) {
    for (let j = 2; j >= 0; j--) {
      const prev = j ? after[j - 1] : bats[0];
      after[j].visible =
        after[j].position.distanceTo(bats[0].position) > 0.055 && !replay;
      after[j].position.copy(prev.position);
      after[j].quaternion.copy(prev.quaternion);
    }
    for (let j = 9; j >= 0; j--) {
      trail[j].position.copy(j ? trail[j - 1].position : ball.position);
      trail[j].visible = trail[j].position.distanceTo(ball.position) < 1;
    }
    sparks.forEach((o, j) => {
      o.visible = flash > 0.02;
      o.scale.setScalar(flash);
      o.position.x += 0.014 * Math.sin(j * 5);
      o.position.y += 0.012 * Math.cos(j * 5);
      o.position.z += 0.005 * Math.sin(j);
    });
    flash *= 0.79;
    kick *= 0.8;
    ripple *= 0.92;
    net.scale.z = 1;
    const attr = net.geometry.attributes.position;
    for (let j = 0; j < attr.count; j++)
      attr.setZ(
        j,
        0.001 * Math.cos(performance.now() / 400 + attr.getX(j) * 6) +
          ripple * 0.04 * Math.sin(performance.now() / 38 + attr.getX(j) * 12),
      );
    attr.needsUpdate = true;
    cam.fov = 58 + kick * 4;
    cam.updateProjectionMatrix();
    cam.position.set(
      bats[0].position.x * 0.18,
      0.71,
      2.05 + Math.max(0, 1.5 - cam.aspect) * 0.85,
    );
    cam.position.y += kick * 0.018 * Math.random();
    cam.lookAt(
      bats[0].position.x * 0.14 +
        ball.position.x * 0.06 * Math.max(0, ball.position.z),
      0.065,
      0.18,
    );
    if (replay) {
      cam.position.set(2.28, 1.45, 0.5);
      cam.lookAt(0, 0, 0);
    }
    shadow.position.set(ball.position.x, 0.003, ball.position.z);
    shadow.visible =
      Math.abs(ball.position.z) < 1.37 && Math.abs(ball.position.x) < 0.76;
    shadow.material.opacity = 0.55 / (1 + ball.position.y * 5);
    if (quality == "Low") r.render(scene, cam);
    else composer.render();
  }
  return {
    bats,
    ball,
    net,
    scene,
    cam,
    draw,
    fx,
    dispose() {
      window.removeEventListener("resize", size);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      map.dispose();
      tex.dispose();
      grain.dispose();
      key.shadow.dispose();
      composer.dispose();
      r.dispose();
      r.domElement.remove();
    },
  };
}
