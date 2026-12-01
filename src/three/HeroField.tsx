import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GacHalf } from '../components/GacFruitArt';

/* ────────────────────────────────────────────────────────────────────────────
   Zero-gravity hero.
   Gac fruit, a halved fruit, seeds, softgels and PURE shot bottles float in a
   box the size of the viewport. A small custom physics step handles drift,
   sphere-sphere collisions, wall bounces, cursor repulsion, drag-and-fling,
   click-to-flick, a shockwave on empty clicks and a gravity switch.
   ──────────────────────────────────────────────────────────────────────────── */

type Kind = 'fruit' | 'half' | 'seed' | 'capsule' | 'shot' | 'ring' | 'ico';
const SPEC: Record<Kind, { r: number; m: number }> = {
  fruit: { r: 1.0, m: 3 },
  half: { r: 0.95, m: 2.4 },
  seed: { r: 0.3, m: 0.35 },
  capsule: { r: 0.38, m: 0.45 },
  shot: { r: 0.6, m: 0.9 },
  ring: { r: 0.46, m: 0.35 },
  ico: { r: 0.44, m: 0.7 },
};

interface Body {
  kind: Kind;
  r: number;
  m: number;
  s: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  q: THREE.Quaternion;
  w: THREE.Vector3;
  home: THREE.Vector3;
  phase: number;
}

const CAM_Z = 11;
const FOV = 38;

/* ───────────────────────── assets (built once per page load) ───────────────────────── */

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function bumpify(g: THREE.BufferGeometry, n: number, radius: number, height: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const centers: THREE.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const rr = Math.sqrt(1 - y * y);
    centers.push(new THREE.Vector3(Math.cos(i * golden) * rr, y, Math.sin(i * golden) * rr));
  }
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length();
    v.normalize();
    let bump = 0;
    for (let k = 0; k < n; k++) {
      const d = v.distanceTo(centers[k]);
      if (d < radius) bump = Math.max(bump, Math.pow(1 - d / radius, 1.7));
    }
    v.multiplyScalar(len * (1 + bump * height));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

let ASSETS: ReturnType<typeof buildAssets> | null = null;
function buildAssets() {
  // Whole fruit: an icosphere covered in soft conical bumps, slightly oval.
  let fruit: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 22);
  fruit.deleteAttribute('normal');
  fruit.deleteAttribute('uv');
  fruit = bumpify(mergeVertices(fruit), 210, 0.17, 0.06);

  // Half fruit: bumpy dome + a cut face textured as rind ring, aril and seeds.
  let dome: THREE.BufferGeometry = new THREE.SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.deleteAttribute('normal');
  dome.deleteAttribute('uv');
  dome = bumpify(mergeVertices(dome), 210, 0.17, 0.06);
  const face = new THREE.CircleGeometry(1.0, 72);

  const arilMap = canvasTexture(512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 20, 256, 256, 256);
    g.addColorStop(0, '#ff4d55');
    g.addColorStop(0.62, '#c8202f');
    g.addColorStop(0.72, '#8f1424');
    g.addColorStop(0.75, '#ffcf8a');
    g.addColorStop(0.8, '#f7a35c');
    g.addColorStop(0.93, '#ff8b3d');
    g.addColorStop(1, '#b8401a');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    const rings = [{ n: 6, d: 70 }, { n: 11, d: 138 }];
    rings.forEach((ring, k) => {
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + k * 0.3;
        c.save();
        c.translate(256 + Math.cos(a) * ring.d, 256 + Math.sin(a) * ring.d);
        c.rotate(a + Math.PI / 2);
        c.fillStyle = '#1c0e0b';
        c.beginPath();
        c.ellipse(0, 0, 19, 28, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(120,70,60,.6)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-14, 0);
        c.quadraticCurveTo(0, -6, 14, 0);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.18)';
        c.beginPath();
        c.ellipse(-5, -9, 5, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    });
  });

  const labelMap = canvasTexture(1024, 256, (c) => {
    c.fillStyle = '#f5e6d8';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#be1e32';
    c.font = '600 92px Unbounded, sans-serif';
    c.textBaseline = 'middle';
    for (let i = 0; i < 2; i++) {
      c.fillText('PURE', 40 + i * 512, 118);
      c.fillStyle = '#130a09';
      c.font = '500 34px Onest, sans-serif';
      c.fillText('Ruvia · 50 ml', 44 + i * 512, 196);
      c.fillStyle = '#be1e32';
      c.font = '600 92px Unbounded, sans-serif';
    }
  });

  const halo = canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,190,140,1)');
    g.addColorStop(0.25, 'rgba(255,120,60,.55)');
    g.addColorStop(1, 'rgba(255,60,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

  const bottle = new THREE.LatheGeometry(
    [
      [0, 0], [0.22, 0], [0.265, 0.04], [0.275, 0.1], [0.275, 0.6], [0.25, 0.68], [0.14, 0.75], [0.12, 0.82],
    ].map(([x, y]) => new THREE.Vector2(x, y - 0.41)),
    48,
  );

  const rind = new THREE.MeshPhysicalMaterial({
    color: '#f0561c',
    roughness: 0.42,
    clearcoat: 0.6,
    clearcoatRoughness: 0.35,
    sheen: 0.6,
    sheenColor: new THREE.Color('#ffb27a'),
    sheenRoughness: 0.5,
  });

  return {
    fruit,
    dome,
    face,
    seed: new THREE.SphereGeometry(1, 24, 16),
    capsule: new THREE.CapsuleGeometry(0.16, 0.42, 8, 20),
    bottle,
    cap: new THREE.CylinderGeometry(0.13, 0.13, 0.16, 32),
    label: new THREE.CylinderGeometry(0.279, 0.279, 0.28, 48, 1, true),
    ring: new THREE.TorusGeometry(0.4, 0.035, 16, 96),
    ico: new THREE.IcosahedronGeometry(0.42, 0),
    stem: new THREE.CylinderGeometry(0.035, 0.05, 0.22, 10),
    mat: {
      rind,
      aril: new THREE.MeshPhysicalMaterial({ map: arilMap, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
      seed: new THREE.MeshPhysicalMaterial({ color: '#2a130e', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2 }),
      capsule: new THREE.MeshPhysicalMaterial({ color: '#ff7a2a', emissive: '#ff3d10', emissiveIntensity: 0.55, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.94 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#b02a1c', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0.15 }),
      cap: new THREE.MeshStandardMaterial({ color: '#1f1311', roughness: 0.35, metalness: 0.4 }),
      label: new THREE.MeshStandardMaterial({ map: labelMap, roughness: 0.55 }),
      ring: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a3a').multiplyScalar(1.5), toneMapped: false }),
      ico: new THREE.MeshStandardMaterial({ color: '#3a1d17', metalness: 0.85, roughness: 0.2, flatShading: true }),
      stem: new THREE.MeshStandardMaterial({ color: '#56704a', roughness: 0.8 }),
      halo: new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }),
    },
    halo,
  };
}
const assets = () => (ASSETS ??= buildAssets());

/* ───────────────────────────── meshes ───────────────────────────── */

function BodyMesh({ kind, s }: { kind: Kind; s: number }) {
  const a = assets();
  switch (kind) {
    case 'fruit':
      return (
        <group scale={[s, s * 1.1, s]}>
          <mesh geometry={a.fruit} material={a.mat.rind} />
          <mesh geometry={a.stem} material={a.mat.stem} position={[0, 1.06, 0]} rotation={[0.2, 0, 0.3]} />
        </group>
      );
    case 'half':
      return (
        <group scale={s} rotation={[Math.PI / 2.4, 0, 0]}>
          <mesh geometry={a.dome} material={a.mat.rind} />
          <mesh geometry={a.face} material={a.mat.aril} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      );
    case 'seed':
      return <mesh geometry={a.seed} material={a.mat.seed} scale={[0.3 * s, 0.11 * s, 0.25 * s]} />;
    case 'capsule':
      return (
        <group scale={s}>
          <mesh geometry={a.capsule} material={a.mat.capsule} />
          <sprite material={a.mat.halo} scale={1.6} />
        </group>
      );
    case 'shot':
      return (
        <group scale={1.3 * s}>
          <mesh geometry={a.bottle} material={a.mat.glass} />
          <mesh geometry={a.label} material={a.mat.label} position={[0, -0.05, 0]} />
          <mesh geometry={a.cap} material={a.mat.cap} position={[0, 0.48, 0]} />
        </group>
      );
    case 'ring':
      return (
        <group scale={s}>
          <mesh geometry={a.ring} material={a.mat.ring} />
          <sprite material={a.mat.halo} scale={1.9} />
        </group>
      );
    case 'ico':
      return <mesh geometry={a.ico} material={a.mat.ico} scale={s} />;
  }
}

/* ───────────────────────────── world ───────────────────────────── */

const LAYOUT_DESKTOP: [Kind, number][] = [
  ['fruit', 0.92], ['half', 0.86], ['fruit', 0.64], ['shot', 0.95], ['shot', 0.78], ['capsule', 1], ['capsule', 0.9],
  ['seed', 1], ['seed', 1], ['seed', 0.85], ['seed', 1.1], ['ring', 1], ['ring', 0.75], ['ico', 1],
];
const LAYOUT_MOBILE: [Kind, number][] = [
  ['fruit', 0.8], ['half', 0.78], ['shot', 0.85], ['capsule', 0.9], ['seed', 1], ['seed', 0.9], ['ring', 0.8],
];

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

function ndcToWorld(nx: number, ny: number, z: number, cam: THREE.Camera, out: THREE.Vector3) {
  tmpA.set(nx, ny, 0.5).unproject(cam);
  tmpB.copy(tmpA).sub(cam.position).normalize();
  const t = (z - cam.position.z) / tmpB.z;
  return out.copy(cam.position).addScaledVector(tmpB, t);
}

interface WorldProps {
  source: RefObject<HTMLElement | null>;
  avoid?: RefObject<HTMLElement | null>;
  gravity: boolean;
  mobile: boolean;
  reduced: boolean;
  onInteract?: () => void;
}

/*
 * Ambient drift stops on its own (WCAG 2.2.2): full strength while the shopper
 * is interacting, fading to still between 4 s and 5.5 s after the last input.
 */
const idleAmount = (lastActive: number) => THREE.MathUtils.clamp(1 - (performance.now() - lastActive - 4000) / 1500, 0, 1);
const lastInput = { t: performance.now() };

const setCursor = (el: HTMLElement | null, c: string) => {
  if (el) el.style.cursor = c;
};

function World({ source, avoid, gravity, mobile, reduced, onInteract }: WorldProps) {
  const { camera, size, gl } = useThree();
  const W = useRef(10);
  const H = useRef(6);

  const bodies = useMemo<Body[]>(() => {
    const layout = mobile ? LAYOUT_MOBILE : LAYOUT_DESKTOP;
    return layout.map(([kind, s], i) => ({
      kind,
      s,
      r: SPEC[kind].r * s,
      m: SPEC[kind].m * s * s,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
      w: new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6),
      home: new THREE.Vector3(),
      phase: i * 1.7,
    }));
  }, [mobile]);

  useEffect(() => {
    lastInput.t = performance.now(); // drift runs for a few seconds after the hero appears
  }, []);

  const groups = useRef<(THREE.Group | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const placed = useRef(false);

  // Viewport box at z = 0 and "home" positions on a sunflower spiral (right side on desktop, top on mobile).
  useEffect(() => {
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    const w = h * (size.width / size.height);
    W.current = w;
    H.current = h;
    const cx = mobile ? 0 : w * 0.2;
    const cy = mobile ? h * 0.26 : h * 0.03;
    const rx = mobile ? w * 0.36 : w * 0.28;
    const ry = mobile ? h * 0.17 : h * 0.37;
    const golden = Math.PI * (3 - Math.sqrt(5));
    bodies.forEach((b, i) => {
      const d = Math.sqrt((i + 0.6) / bodies.length);
      b.home.set(cx + Math.cos(i * golden) * d * rx, cy + Math.sin(i * golden) * d * ry, (((i * 37) % 7) / 7 - 0.5) * 1.6);
      if (!placed.current) {
        b.pos.copy(b.home);
        if (!reduced) {
          // Launch from below the fold so everything floats up into place on load.
          b.pos.y -= h * 0.85 + (i % 4) * 0.4;
          b.vel.set((Math.random() - 0.5) * 1.5, 7.5 + Math.random() * 2.5, 0);
        }
      }
    });
    placed.current = true;
  }, [size.width, size.height, bodies, mobile, reduced]);

  // Pointer tracking on the whole hero section (so text overlays don't block it).
  const pointer = useRef({ nx: 0, ny: 0, active: false, world: new THREE.Vector3(99, 99, 0), prev: new THREE.Vector3(99, 99, 0), vel: new THREE.Vector3() });
  const drag = useRef<{ i: number; t: number; x: number; y: number; moved: boolean } | null>(null);
  const avoidBox = useRef<{ x0: number; x1: number; y0: number; y1: number } | null>(null);

  useEffect(() => {
    const el = source.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      lastInput.t = performance.now();
      const r = gl.domElement.getBoundingClientRect();
      pointer.current.nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.ny = -((e.clientY - r.top) / r.height) * 2 + 1;
      pointer.current.active = true;
      if (drag.current && Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 6) drag.current.moved = true;
    };
    const leave = () => {
      pointer.current.active = false;
    };
    const up = () => {
      const d = drag.current;
      if (!d) return;
      const b = bodies[d.i];
      if (!d.moved && performance.now() - d.t < 280) {
        // Click: flick the object upward with spin.
        b.vel.set((Math.random() - 0.5) * 6, 5 + Math.random() * 4, (Math.random() - 0.5) * 2);
        b.w.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      } else {
        b.vel.clampLength(0, 22);
      }
      drag.current = null;
      setCursor(source.current, '');
      document.body.style.userSelect = '';
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', leave);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [source, gl, bodies]);

  // Keep floating objects away from the headline block.
  useEffect(() => {
    const measure = () => {
      const a = avoid?.current;
      if (!a || mobile) {
        avoidBox.current = null;
        return;
      }
      const c = gl.domElement.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      const toN = (x: number, y: number) => [((x - c.left) / c.width) * 2 - 1, -((y - c.top) / c.height) * 2 + 1];
      const [ax, ay] = toN(r.left, r.top);
      const [bx, by] = toN(r.right, r.bottom);
      const p0 = ndcToWorld(ax, ay, 0, camera, new THREE.Vector3());
      const p1 = ndcToWorld(bx, by, 0, camera, new THREE.Vector3());
      avoidBox.current = { x0: p0.x, x1: p1.x, y0: p1.y, y1: p0.y };
    };
    measure();
    const t = window.setTimeout(measure, 900);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [avoid, camera, gl, mobile, size.width, size.height]);

  // Switching gravity off gives everything a lift back into the air.
  const wasGravity = useRef(gravity);
  useEffect(() => {
    lastInput.t = performance.now();
    if (wasGravity.current && !gravity) {
      bodies.forEach((b) => {
        b.vel.y += 5 + Math.random() * 4;
        b.vel.x += (Math.random() - 0.5) * 3;
        b.w.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
      });
    }
    wasGravity.current = gravity;
  }, [gravity, bodies]);

  const shockwave = () => {
    const p = pointer.current.world;
    bodies.forEach((b) => {
      tmpA.subVectors(b.pos, p);
      const d = Math.max(0.4, tmpA.length());
      tmpA.normalize().multiplyScalar(14 / (1 + d * d * 0.18));
      b.vel.add(tmpA);
      b.vel.y += 1.5;
      b.w.x += (Math.random() - 0.5) * 6;
      b.w.y += (Math.random() - 0.5) * 6;
    });
  };
  const grabbedAt = useRef(0);
  const onMissed = useRef(shockwave);
  onMissed.current = shockwave;
  useEffect(() => {
    const el = source.current;
    if (!el) return;
    const click = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('a, button, input, label') || drag.current || performance.now() - grabbedAt.current < 500) return;
      onMissed.current();
    };
    el.addEventListener('click', click);
    return () => el.removeEventListener('click', click);
  }, [source]);

  const grab = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    grabbedAt.current = performance.now();
    drag.current = { i, t: performance.now(), x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, moved: false };
    lastInput.t = performance.now();
    setCursor(source.current, 'grabbing');
    onInteract?.();
    document.body.style.userSelect = 'none';
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const t = state.clock.elapsedTime;
    const P = pointer.current;
    const w = W.current;
    const h = H.current;

    // Camera drifts with the pointer for parallax depth.
    const tx = P.active ? P.nx * 0.5 : 0;
    const ty = P.active ? P.ny * 0.3 : 0;
    camera.position.x += (tx - camera.position.x) * 0.04;
    camera.position.y += (ty - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    ndcToWorld(P.nx, P.ny, 0, camera, P.world);
    if (P.prev.x === 99) P.prev.copy(P.world);
    P.vel.subVectors(P.world, P.prev).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 30);
    P.prev.copy(P.world);

    if (light.current) {
      const lx = P.active ? P.world.x : w * 0.25;
      const ly = P.active ? P.world.y : h * 0.2;
      light.current.position.x += (lx - light.current.position.x) * 0.12;
      light.current.position.y += (ly - light.current.position.y) * 0.12;
    }

    const steps = 2;
    const sdt = dt / steps;
    const box = avoidBox.current;
    const drift = reduced ? 0 : idleAmount(lastInput.t);
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (drag.current?.i === i) {
          ndcToWorld(P.nx, P.ny, b.pos.z, camera, tmpA);
          b.vel.subVectors(tmpA, b.pos).multiplyScalar(18).clampLength(0, 40);
          b.w.multiplyScalar(0.96);
        } else {
          if (gravity) {
            b.vel.y -= 15 * sdt;
            b.vel.z += -b.pos.z * 3 * sdt;
          } else {
            if (drift > 0) {
              b.vel.x += Math.sin(t * 0.45 + b.phase) * 0.35 * drift * sdt;
              b.vel.y += Math.cos(t * 0.38 + b.phase * 1.3) * 0.35 * drift * sdt;
              b.vel.z += Math.sin(t * 0.3 + b.phase * 0.7) * 0.25 * drift * sdt;
            }
            tmpA.subVectors(b.home, b.pos);
            b.vel.addScaledVector(tmpA, (reduced ? 0.6 : 0.22) * sdt);
            if (box && b.pos.x + b.r > box.x0 && b.pos.x - b.r < box.x1 && b.pos.y + b.r > box.y0 && b.pos.y - b.r < box.y1) {
              b.vel.x += (b.pos.x + b.r - box.x0) * 2.2 * sdt;
            }
          }
          if (P.active && !drag.current) {
            const dx = b.pos.x - P.world.x;
            const dy = b.pos.y - P.world.y;
            const d = Math.hypot(dx, dy);
            const R = b.r + 1.3;
            if (d < R && d > 1e-4) {
              const f = (1 - d / R) * 30;
              b.vel.x += (dx / d) * f * sdt;
              b.vel.y += (dy / d) * f * sdt;
              b.vel.addScaledVector(P.vel, (1 - d / R) * 0.9 * sdt);
            }
          }
          b.vel.multiplyScalar(Math.exp(-(gravity ? 0.12 : 0.85) * sdt));
        }
        b.pos.addScaledVector(b.vel, sdt);

        // Walls of the viewport box.
        const hw = w / 2 - b.r;
        const hh = h / 2 - b.r;
        const rest = gravity ? 0.5 : 0.82;
        if (b.pos.x > hw) { b.pos.x = hw; if (b.vel.x > 0) { b.vel.x *= -rest; b.w.y += b.vel.y * 0.3; } }
        if (b.pos.x < -hw) { b.pos.x = -hw; if (b.vel.x < 0) { b.vel.x *= -rest; b.w.y -= b.vel.y * 0.3; } }
        if (b.pos.y > hh) { b.pos.y = hh; if (b.vel.y > 0) b.vel.y *= -rest; }
        if (b.pos.y < -hh) {
          b.pos.y = -hh;
          if (b.vel.y < 0) b.vel.y *= -rest;
          if (gravity) {
            b.vel.x *= 0.985;
            b.w.z = -b.vel.x / Math.max(b.r, 0.2);
          }
        }
        if (b.pos.z > 1.5) { b.pos.z = 1.5; if (b.vel.z > 0) b.vel.z *= -rest; }
        if (b.pos.z < -1.8) { b.pos.z = -1.8; if (b.vel.z < 0) b.vel.z *= -rest; }
      }

      // Sphere-sphere collisions with mass-weighted impulses.
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const c = bodies[j];
          tmpA.subVectors(c.pos, a.pos);
          const dist = tmpA.length();
          const min = a.r + c.r;
          if (dist >= min || dist < 1e-5) continue;
          tmpA.divideScalar(dist);
          const ia = drag.current?.i === i ? 0 : 1 / a.m;
          const ic = drag.current?.i === j ? 0 : 1 / c.m;
          const sum = ia + ic || 1;
          const overlap = (min - dist) * 0.8;
          a.pos.addScaledVector(tmpA, -overlap * (ia / sum));
          c.pos.addScaledVector(tmpA, overlap * (ic / sum));
          const vn = tmpB.subVectors(c.vel, a.vel).dot(tmpA);
          if (vn < 0) {
            const e = gravity ? 0.35 : 0.7;
            const jImp = (-(1 + e) * vn) / sum;
            a.vel.addScaledVector(tmpA, -jImp * ia);
            c.vel.addScaledVector(tmpA, jImp * ic);
            a.w.x += (Math.random() - 0.5) * jImp * 0.6;
            c.w.y += (Math.random() - 0.5) * jImp * 0.6;
          }
        }
      }
    }

    // Integrate rotation and write transforms.
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (drift > 0 && !gravity) {
        b.w.x += Math.sin(t * 0.2 + b.phase) * 0.02 * drift * dt;
        b.w.y += 0.04 * drift * dt;
      }
      // Once idle, spin dies away faster so everything comes to rest.
      b.w.multiplyScalar(Math.exp(-(gravity ? 1.2 : 0.4 + (1 - drift) * 1.2) * dt)).clampLength(0, 14);
      const ang = b.w.length() * dt;
      if (ang > 1e-6) {
        tmpQ.setFromAxisAngle(tmpA.copy(b.w).normalize(), ang);
        b.q.premultiply(tmpQ);
      }
      const g = groups.current[i];
      if (g) {
        g.position.copy(b.pos);
        g.quaternion.copy(b.q);
      }
    }
  });

  return (
    <>
      <pointLight ref={light} position={[2, 1, 3.2]} intensity={16} distance={10} decay={2} color="#ff7a2e" />
      {bodies.map((b, i) => (
        <group
          key={i}
          ref={(g) => {
            groups.current[i] = g;
          }}
          onPointerDown={grab(i)}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (!drag.current) setCursor(source.current, 'grab');
          }}
          onPointerOut={() => {
            if (!drag.current) setCursor(source.current, '');
          }}
        >
          <BodyMesh kind={b.kind} s={b.s} />
        </group>
      ))}
    </>
  );
}

/* ───────────────────────────── embers ───────────────────────────── */

function Embers({ count, reduced }: { count: number; reduced: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const { size } = useThree();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 22;
      p[i * 3 + 1] = (Math.random() - 0.5) * 12;
      p[i * 3 + 2] = -4 + Math.random() * 5;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, [count]);
  const speeds = useMemo(() => Array.from({ length: count }, () => 0.08 + Math.random() * 0.3), [count]);
  useFrame((state, dt) => {
    const pts = ref.current;
    const drift = reduced ? 0 : idleAmount(lastInput.t);
    if (!pts || drift === 0) return;
    const a = pts.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) + speeds[i] * drift * dt;
      if (y > 6.5) y = -6.5;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(state.clock.elapsedTime * 0.3 + i) * 0.002);
    }
    a.needsUpdate = true;
    pts.rotation.y = state.pointer.x * 0.06;
  });
  return (
    <points ref={ref} geometry={geo} scale={size.width < 700 ? 0.6 : 1}>
      <pointsMaterial size={0.06} map={assets().halo} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#ffb27a" opacity={0.75} sizeAttenuation />
    </points>
  );
}

/* ───────────────────────────── canvas ───────────────────────────── */

export default function HeroField({
  source,
  avoid,
  gravity,
  mobile,
  reduced,
  onInteract,
}: {
  source: RefObject<HTMLElement | null>;
  avoid?: RefObject<HTMLElement | null>;
  gravity: boolean;
  mobile: boolean;
  reduced: boolean;
  onInteract?: () => void;
}) {
  // Pixel ratio capped at 1.5 (1.25 on phones); drops to 1 if frames slow down.
  const [dpr, setDpr] = useState<number>(mobile ? 1.25 : Math.min(1.5, window.devicePixelRatio || 1));
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState !== 'hidden');
  const wrap = useRef<HTMLDivElement>(null);

  // Pause rendering when the hero is scrolled away or the tab is hidden.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    const vis = () => setTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  const visible = onScreen && tabVisible;

  return (
    <div ref={wrap} className="hero-canvas" role="img" aria-label="3D Gac fruit, seeds, softgels and PURE shot bottles floating. Drag them, or switch gravity on to drop them.">
      <Canvas
        dpr={dpr}
        frameloop={visible ? 'always' : 'never'}
        camera={{ position: [0, 0, CAM_Z], fov: FOV, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        eventSource={source as RefObject<HTMLElement>}
        eventPrefix="client"
        fallback={
          <div className="d-grid h-100" style={{ placeItems: 'center end', paddingRight: '8vw' }}>
            <GacHalf size={360} />
          </div>
        }
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[-5, 6, 6]} intensity={1.8} color="#ffd9b8" />
        <spotLight position={[6, -3, -4]} intensity={80} angle={0.8} penumbra={1} color="#ff3b4e" />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} color="#ffd2b0" position={[0, 5, -6]} scale={[10, 2, 1]} />
          <Lightformer form="circle" intensity={4} color="#ff8b3d" position={[-6, 1, 2]} scale={3} />
          <Lightformer form="ring" intensity={6} color="#ff3b4e" position={[6, -1, 1]} scale={3} />
          <Lightformer form="rect" intensity={1.5} color="#f5e6d8" position={[0, -4, 4]} scale={[8, 1, 1]} />
        </Environment>
        <World source={source} avoid={avoid} gravity={gravity} mobile={mobile} reduced={reduced} onInteract={onInteract} />
        {!mobile && <Embers count={160} reduced={reduced} />}
      </Canvas>
    </div>
  );
}
