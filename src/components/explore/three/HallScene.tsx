"use client";
/**
 * Inside a hall — a realistic, walk-around 3D interior built from the hall's published size:
 * marble floor, banquet carpet, panelled walls, coffered ceiling with chandeliers, stage + LED wall,
 * mezzanine with stairs, archway entrance, green rooms and the kitchen — and real seating for the
 * chosen set-up. Hotspot pins fly the camera to each area.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Environment, Lightformer } from "@react-three/drei";
import type { Zone } from "@/data/explore";
import { hallGeometry, type Spot } from "./geometry";
import { carpetTex, kitchenFloorTex, ledTex, marbleTex, panelTex, steelTex, tileTex } from "./textures";

export type Layout = "theatre" | "banquet";

type Props = { zone: Zone; layout: Layout };

/* ─── shared materials ───────────────────────────────────────────────── */
const gold = new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 0.85, roughness: 0.3 });
const cream = new THREE.MeshStandardMaterial({ color: "#f2ece2", roughness: 0.55 });
const walnut = new THREE.MeshStandardMaterial({ color: "#3a2418", roughness: 0.5 });
const black = new THREE.MeshStandardMaterial({ color: "#121214", roughness: 0.6 });
const gloss = new THREE.MeshStandardMaterial({ color: "#0e0e10", roughness: 0.18, metalness: 0.2 });
const velvet = new THREE.MeshStandardMaterial({ color: "#6e0d12", roughness: 0.95 });
const glass = new THREE.MeshStandardMaterial({ color: "#d4ecf7", transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1 });
const lightPanel = new THREE.MeshStandardMaterial({ color: "#fffaf0", emissive: "#fff1d6", emissiveIntensity: 1.6, toneMapped: false });
const cloth = new THREE.MeshStandardMaterial({ color: "#fbfaf7", roughness: 0.92 });
const cushion = new THREE.MeshStandardMaterial({ color: "#8c1a20", roughness: 0.85 });
const daylight = new THREE.MeshBasicMaterial({ color: "#fbf7ee", toneMapped: false });

/* ─── chair geometry (merged once) ───────────────────────────────────── */
function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}
const CHAIR_FRAME = mergeGeometries([
  box(0.03, 0.45, 0.03, -0.2, 0.225, -0.19), box(0.03, 0.45, 0.03, 0.2, 0.225, -0.19),
  box(0.03, 0.95, 0.03, -0.2, 0.475, 0.2), box(0.03, 0.95, 0.03, 0.2, 0.475, 0.2),
  box(0.43, 0.04, 0.03, 0, 0.94, 0.2), box(0.43, 0.03, 0.03, 0, 0.62, 0.2),
])!;
const CHAIR_PAD = mergeGeometries([box(0.42, 0.07, 0.42, 0, 0.48, 0), box(0.37, 0.3, 0.045, 0, 0.78, 0.19)])!;

/* ─── walls with door openings ───────────────────────────────────────── */
type Opening = { c: number; w: number; h: number };
function Wall({ axis, at, from, to, H, openings = [], t = 0.3, mat }: {
  axis: "x" | "z"; at: number; from: number; to: number; H: number; openings?: Opening[]; t?: number; mat: THREE.Material;
}) {
  const segs: { a: number; b: number; y0: number; y1: number }[] = [];
  let cur = from;
  [...openings].sort((p, q) => p.c - q.c).forEach((o) => {
    const a = o.c - o.w / 2, b = o.c + o.w / 2;
    if (a > cur) segs.push({ a: cur, b: a, y0: 0, y1: H });
    segs.push({ a, b, y0: o.h, y1: H });
    cur = b;
  });
  if (cur < to) segs.push({ a: cur, b: to, y0: 0, y1: H });
  return (
    <>
      {segs.map((s, i) => {
        const len = s.b - s.a, mid = (s.a + s.b) / 2, h = s.y1 - s.y0;
        if (h <= 0.01 || len <= 0.01) return null;
        return (
          <mesh
            key={i}
            material={mat}
            position={axis === "z" ? [at, s.y0 + h / 2, mid] : [mid, s.y0 + h / 2, at]}
            receiveShadow
          >
            <boxGeometry args={axis === "z" ? [t, h, len] : [len, h, t]} />
          </mesh>
        );
      })}
    </>
  );
}

/* ─── seating ────────────────────────────────────────────────────────── */
type ChairT = { x: number; y: number; z: number; r: number };

function seating(zone: Zone, layout: Layout) {
  const spec = zone.hall!;
  const g = hallGeometry(spec);
  const { W, L } = g;
  const x0 = -W / 2 + 1.3, x1 = W / 2 - 1.3;
  const zStart = -L / 2 + g.stageD + 0.3 + (L > 30 ? 4 : 2.2);
  const zEnd = L / 2 - (L > 30 ? 4 : 2.2);
  const aisle = W > 12 ? 2 : 1.2;
  const chairs: ChairT[] = [];
  const tables: { x: number; z: number }[] = [];

  if (layout === "theatre") {
    const n = spec.capacity.theatre;
    const px = 0.56;
    const half = Math.floor(((x1 - x0) - aisle) / 2 / px);
    const cols = half * 2;
    const rows = Math.ceil(n / cols);
    const cross = 1.4; // cross aisle every 14 rows
    const blocks = Math.floor(rows / 14);
    const pz = Math.max(0.82, Math.min(0.98, (zEnd - zStart - blocks * cross) / rows));
    let placed = 0;
    for (let r = 0; r < rows && placed < n; r++) {
      const z = zStart + r * pz + Math.floor(r / 14) * cross;
      if (z > zEnd) break;
      for (let c = 0; c < cols && placed < n; c++) {
        const side = c < half ? -1 : 1;
        const k = c < half ? half - 1 - c : c - half;
        chairs.push({ x: side * (aisle / 2 + px / 2 + k * px), y: 0, z, r: 0 });
        placed++;
      }
    }
  } else {
    const T = Math.ceil(spec.capacity.banquet / 10);
    const p = W < 12 ? 2.9 : 3.3;
    let cols = Math.max(1, Math.floor((x1 - x0 - (W > 12 ? aisle : 0)) / p));
    const rows = Math.ceil(T / cols);
    const pz = Math.max(2.75, Math.min(p, (zEnd - zStart) / Math.max(rows, 1)));
    if (cols === 1) cols = 1;
    const span = cols * p + (W > 12 && cols >= 4 ? aisle : 0);
    let made = 0;
    for (let r = 0; r < rows && made < T; r++) {
      for (let c = 0; c < cols && made < T; c++) {
        const gap = W > 12 && cols >= 4 && c >= cols / 2 ? aisle : 0;
        const x = -span / 2 + p / 2 + c * p + gap;
        const z = zStart + pz / 2 + r * pz;
        if (z > zEnd) break;
        tables.push({ x, z });
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          chairs.push({ x: x + Math.sin(a) * 1.28, y: 0, z: z + Math.cos(a) * 1.28, r: a });
        }
        made++;
      }
    }
  }
  return { chairs, tables, zStart, zEnd };
}

function Seating({ zone, layout }: { zone: Zone; layout: Layout }) {
  const { chairs, tables } = useMemo(() => seating(zone, layout), [zone, layout]);
  const frame = useRef<THREE.InstancedMesh>(null);
  const pad = useRef<THREE.InstancedMesh>(null);
  const tab = useRef<THREE.InstancedMesh>(null);
  const flower = useRef<THREE.InstancedMesh>(null);
  const vase = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    chairs.forEach((c, i) => {
      q.setFromAxisAngle(up, c.r);
      m.compose(new THREE.Vector3(c.x, c.y, c.z), q, one);
      frame.current!.setMatrixAt(i, m);
      pad.current!.setMatrixAt(i, m);
    });
    frame.current!.instanceMatrix.needsUpdate = true;
    pad.current!.instanceMatrix.needsUpdate = true;
    if (tab.current && flower.current && vase.current) {
      const col = new THREE.Color();
      const palette = ["#f4b6c0", "#ffffff", "#e8606a", "#f7d6a0"];
      tables.forEach((t, i) => {
        m.makeTranslation(t.x, 0.38, t.z);
        tab.current!.setMatrixAt(i, m);
        m.makeTranslation(t.x, 0.92, t.z);
        vase.current!.setMatrixAt(i, m);
        m.makeTranslation(t.x, 1.12, t.z);
        flower.current!.setMatrixAt(i, m);
        flower.current!.setColorAt(i, col.set(palette[i % palette.length]));
      });
      tab.current.instanceMatrix.needsUpdate = true;
      vase.current.instanceMatrix.needsUpdate = true;
      flower.current.instanceMatrix.needsUpdate = true;
      if (flower.current.instanceColor) flower.current.instanceColor.needsUpdate = true;
    }
  }, [chairs, tables]);

  return (
    <group>
      <instancedMesh ref={frame} args={[CHAIR_FRAME, gold, chairs.length]} castShadow />
      <instancedMesh ref={pad} args={[CHAIR_PAD, cushion, chairs.length]} castShadow receiveShadow />
      {tables.length > 0 && (
        <>
          <instancedMesh ref={tab} args={[undefined, cloth, tables.length]} castShadow receiveShadow>
            <cylinderGeometry args={[0.9, 1.0, 0.76, 36]} />
          </instancedMesh>
          <instancedMesh ref={vase} args={[undefined, gold, tables.length]}>
            <cylinderGeometry args={[0.06, 0.09, 0.32, 12]} />
          </instancedMesh>
          <instancedMesh ref={flower} args={[undefined, undefined, tables.length]} castShadow>
            <icosahedronGeometry args={[0.2, 1]} />
            <meshStandardMaterial roughness={0.8} />
          </instancedMesh>
        </>
      )}
    </group>
  );
}

/* ─── ceiling: coffers, light panels, chandeliers ────────────────────── */
function Ceiling({ W, L, H }: { W: number; L: number; H: number }) {
  const grand = H > 6;
  const step = grand ? 6 : 3;
  const panels = useMemo(() => {
    const o: [number, number][] = [];
    for (let x = -W / 2 + step / 2; x < W / 2; x += step)
      for (let z = -L / 2 + step / 2; z < L / 2; z += step) o.push([x, z]);
    return o;
  }, [W, L, step]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    panels.forEach(([x, z], i) => {
      m.makeTranslation(x, H - 0.31, z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [panels, H]);
  const ps = grand ? 2.6 : 0.9;
  return (
    <group>
      <mesh position={[0, H + 0.15, 0]} material={cream}>
        <boxGeometry args={[W + 0.6, 0.3, L + 0.6]} />
      </mesh>
      {/* coffer beams */}
      {grand &&
        Array.from({ length: Math.floor(W / step) + 1 }, (_, i) => (
          <mesh key={`bx${i}`} position={[-W / 2 + i * step, H - 0.25, 0]} material={cream}>
            <boxGeometry args={[0.45, 0.5, L]} />
          </mesh>
        ))}
      {grand &&
        Array.from({ length: Math.floor(L / step) + 1 }, (_, i) => (
          <mesh key={`bz${i}`} position={[0, H - 0.25, -L / 2 + i * step]} material={cream}>
            <boxGeometry args={[W, 0.5, 0.45]} />
          </mesh>
        ))}
      <instancedMesh ref={ref} args={[undefined, lightPanel, panels.length]}>
        <boxGeometry args={[ps, 0.02, ps]} />
      </instancedMesh>
    </group>
  );
}

function Chandeliers({ pts, H }: { pts: [number, number][]; H: number }) {
  const crystals = useMemo(() => {
    const o: [number, number, number][] = [];
    pts.forEach(([x, z]) => {
      const top = H - 1.4;
      [[1.3, 28, 0], [0.95, 20, -0.45], [0.55, 12, -0.85]].forEach(([r, n, dy]) => {
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          o.push([x + Math.cos(a) * r, top + dy, z + Math.sin(a) * r]);
          o.push([x + Math.cos(a) * r, top + dy - 0.28, z + Math.sin(a) * r]);
        }
      });
    });
    return o;
  }, [pts, H]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    crystals.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y, z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [crystals]);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, crystals.length]}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshStandardMaterial color="#fff8e8" emissive="#ffe2a8" emissiveIntensity={2.2} toneMapped={false} />
      </instancedMesh>
      {pts.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, H - 0.6, 0]} material={gold}>
            <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
          </mesh>
          <mesh position={[0, H - 1.55, 0]} material={gold}>
            <torusGeometry args={[1.3, 0.035, 6, 40]} />
          </mesh>
          <mesh position={[0, H - 1.9, 0]}>
            <sphereGeometry args={[0.32, 16, 12]} />
            <meshStandardMaterial color="#fff4d8" emissive="#ffd894" emissiveIntensity={2.5} toneMapped={false} />
          </mesh>
          {i < 5 && <pointLight position={[0, H - 2.2, 0]} intensity={55} distance={26} decay={2} color="#ffd9a0" />}
        </group>
      ))}
    </group>
  );
}

/* ─── stage ──────────────────────────────────────────────────────────── */
function Stage({ zone, g }: { zone: Zone; g: ReturnType<typeof hallGeometry> }) {
  const { W, L, H, stageD, stageW, stageH } = g;
  const z0 = -L / 2 + 0.3;
  const ledW = Math.min(stageW * 0.84, 17);
  const ledH = Math.min(ledW * 0.5, H - stageH - (H > 6 ? 2 : 0.7));
  const ledY = stageH + 0.5 + ledH / 2;
  const led = useMemo(() => ledTex(zone.name), [zone.name]);
  const flowers = useMemo(() => {
    const o: [number, number][] = [];
    for (let x = -stageW / 2 + 0.3; x <= stageW / 2 - 0.3; x += 0.32) if (Math.abs(x) > 1.7) o.push([x, z0 + stageD + 0.15]);
    return o;
  }, [stageW, stageD, z0]);
  const fl = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const pal = ["#ffffff", "#f4b6c0", "#e8606a", "#fbe3ea"];
    flowers.forEach(([x, z], i) => {
      m.makeTranslation(x, stageH + 0.18, z - 0.25);
      fl.current!.setMatrixAt(i, m);
      fl.current!.setColorAt(i, c.set(pal[i % pal.length]));
    });
    fl.current!.instanceMatrix.needsUpdate = true;
    if (fl.current!.instanceColor) fl.current!.instanceColor.needsUpdate = true;
  }, [flowers, stageH]);
  const spotTargets = useMemo(() => {
    const t = new THREE.Object3D();
    t.position.set(0, stageH, z0 + stageD / 2);
    return t;
  }, [stageH, z0, stageD]);

  return (
    <group>
      <mesh position={[0, stageH / 2, z0 + stageD / 2]} material={walnut} castShadow receiveShadow>
        <boxGeometry args={[stageW, stageH, stageD]} />
      </mesh>
      <mesh position={[0, stageH + 0.02, z0 + stageD / 2]} material={gloss} receiveShadow>
        <boxGeometry args={[stageW, 0.04, stageD]} />
      </mesh>
      <mesh position={[0, stageH - 0.04, z0 + stageD + 0.005]} material={gold}>
        <boxGeometry args={[stageW, 0.08, 0.02]} />
      </mesh>
      {/* steps */}
      {[1, 2, 3].map((s) => (
        <mesh key={s} position={[0, (stageH * s) / 8 + 0.0, z0 + stageD + 0.2 * (4 - s) * 1.0]} material={walnut} castShadow receiveShadow>
          <boxGeometry args={[3, (stageH * s) / 4, 0.4]} />
        </mesh>
      ))}
      {/* LED wall + frame */}
      <mesh position={[0, ledY, z0 + 0.15]} material={black}>
        <boxGeometry args={[ledW + 0.3, ledH + 0.3, 0.2]} />
      </mesh>
      <mesh position={[0, ledY, z0 + 0.26]}>
        <planeGeometry args={[ledW, ledH]} />
        <meshBasicMaterial map={led} toneMapped={false} />
      </mesh>
      {/* velvet drapes */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (ledW / 2 + 1.2), (H - 0.3) / 2, z0 + 0.25]} material={velvet} castShadow>
          <boxGeometry args={[1.8, H - 0.3, 0.25]} />
        </mesh>
      ))}
      {/* speakers */}
      {[-1, 1].map((s) => (
        <mesh key={`sp${s}`} position={[s * (stageW / 2 - 0.6), stageH + 1.25, z0 + stageD - 1]} material={black} castShadow>
          <boxGeometry args={[0.8, 2.5, 0.7]} />
        </mesh>
      ))}
      {/* podium */}
      <group position={[stageW * 0.3, stageH, z0 + stageD - 1.6]}>
        <mesh position={[0, 0.55, 0]} material={walnut} castShadow>
          <boxGeometry args={[0.75, 1.1, 0.55]} />
        </mesh>
        <mesh position={[0, 0.55, 0.28]} material={gold}>
          <boxGeometry args={[0.5, 0.5, 0.01]} />
        </mesh>
        <mesh position={[0, 1.3, 0.1]} rotation-x={0.5} material={black}>
          <cylinderGeometry args={[0.01, 0.01, 0.45]} />
        </mesh>
      </group>
      {/* lighting truss */}
      {H > 5 && (
        <group position={[0, Math.min(H - 0.9, ledY + ledH / 2 + 1.6), z0 + stageD * 0.7]}>
          <mesh>
            <boxGeometry args={[stageW, 0.35, 0.35]} />
            <meshStandardMaterial color="#8d9196" metalness={0.8} roughness={0.35} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} position={[-stageW / 2 + ((i + 0.5) * stageW) / 6, -0.35, 0]} rotation-x={0.6} material={black}>
              <cylinderGeometry args={[0.14, 0.18, 0.4, 12]} />
            </mesh>
          ))}
        </group>
      )}
      <instancedMesh ref={fl} args={[undefined, undefined, flowers.length]} castShadow>
        <icosahedronGeometry args={[0.17, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <primitive object={spotTargets} />
      {[-1, 1].map((s) => (
        <spotLight
          key={`sl${s}`}
          position={[s * W * 0.3, H - 0.6, z0 + stageD + Math.min(10, L * 0.2)]}
          target={spotTargets}
          intensity={H > 6 ? 900 : 160}
          angle={0.42}
          penumbra={0.65}
          distance={60}
          decay={2}
          color="#fff0d8"
        />
      ))}
    </group>
  );
}

/* ─── mezzanine ──────────────────────────────────────────────────────── */
function Mezzanine({ g }: { g: ReturnType<typeof hallGeometry> }) {
  const { W, L, mezzD, mezzY } = g;
  if (!mezzD) return null;
  const front = L / 2 - mezzD;
  const steps = Math.ceil(mezzY / 0.18);
  const run = 0.3;
  const sx = -W / 2 + 1.0;
  const floor = marbleTex([W / 2.4, mezzD / 2.4]);
  const cols = Math.max(2, Math.round(W / 7));
  const cocktails = Math.max(2, Math.floor(W / 6));
  return (
    <group>
      <mesh position={[0, mezzY - 0.18, L / 2 - mezzD / 2]} castShadow receiveShadow>
        <boxGeometry args={[W, 0.36, mezzD]} />
        <meshStandardMaterial map={floor} roughness={0.2} />
      </mesh>
      <mesh position={[0, mezzY - 0.2, front - 0.06]} material={cream}>
        <boxGeometry args={[W, 0.6, 0.14]} />
      </mesh>
      <mesh position={[0, mezzY - 0.46, front - 0.14]} material={gold}>
        <boxGeometry args={[W, 0.05, 0.02]} />
      </mesh>
      {/* glass balustrade + gold handrail */}
      <mesh position={[0, mezzY + 0.52, front + 0.05]} material={glass}>
        <boxGeometry args={[W - 2.2, 1.05, 0.03]} />
      </mesh>
      <mesh position={[0, mezzY + 1.06, front + 0.05]} material={gold}>
        <boxGeometry args={[W - 2.2, 0.05, 0.07]} />
      </mesh>
      {/* columns */}
      {Array.from({ length: cols }, (_, i) => (
        <group key={i} position={[-W / 2 + ((i + 0.5) * W) / cols, 0, front + 0.5]}>
          <mesh position={[0, (mezzY - 0.36) / 2, 0]} material={cream} castShadow>
            <cylinderGeometry args={[0.28, 0.3, mezzY - 0.36, 24]} />
          </mesh>
          <mesh position={[0, 0.12, 0]} material={gold}>
            <cylinderGeometry args={[0.36, 0.38, 0.24, 24]} />
          </mesh>
          <mesh position={[0, mezzY - 0.46, 0]} material={gold}>
            <cylinderGeometry args={[0.38, 0.3, 0.2, 24]} />
          </mesh>
        </group>
      ))}
      {/* stair along the west wall */}
      {Array.from({ length: steps }, (_, i) => (
        <mesh key={`s${i}`} position={[sx, ((i + 1) * mezzY) / steps / 2, front - (steps - i) * run + run / 2]} material={cream} castShadow receiveShadow>
          <boxGeometry args={[1.6, ((i + 1) * mezzY) / steps, run]} />
        </mesh>
      ))}
      <mesh
        position={[sx + 0.82, mezzY / 2 + 0.5, front - (steps * run) / 2]}
        rotation-x={Math.atan2(mezzY, steps * run)}
        material={glass}
      >
        <boxGeometry args={[0.03, 1, Math.hypot(mezzY, steps * run)]} />
      </mesh>
      {/* cocktail tables up top */}
      {Array.from({ length: cocktails }, (_, i) => (
        <group key={`ct${i}`} position={[-W / 2 + 3 + (i * (W - 6)) / Math.max(1, cocktails - 1), mezzY, L / 2 - mezzD / 2 + 0.6]}>
          <mesh position={[0, 0.55, 0]} material={gold}><cylinderGeometry args={[0.04, 0.2, 1.1, 10]} /></mesh>
          <mesh position={[0, 1.1, 0]} material={cloth} castShadow><cylinderGeometry args={[0.38, 0.38, 0.04, 24]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ─── entrance ───────────────────────────────────────────────────────── */
function Entrance({ g }: { g: ReturnType<typeof hallGeometry> }) {
  const { L, H, entranceW } = g;
  const eh = Math.min(3.6, H - 0.5);
  const z = L / 2;
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (entranceW / 2 + 0.25), eh / 2 + 0.2, z - 0.2]} material={cream} castShadow>
          <boxGeometry args={[0.5, eh + 0.4, 0.5]} />
        </mesh>
      ))}
      <mesh position={[0, eh + 0.35, z - 0.2]} material={gold}>
        <boxGeometry args={[entranceW + 1.1, 0.3, 0.55]} />
      </mesh>
      <mesh position={[0, eh + 0.6, z - 0.22]}>
        <boxGeometry args={[entranceW + 1.1, 0.25, 0.5]} />
        <meshStandardMaterial color="#d9161c" roughness={0.4} />
      </mesh>
      {/* open glass doors */}
      {[-1, 1].map((s) => (
        <mesh key={`d${s}`} position={[s * (entranceW / 2 - 0.45), eh / 2, z - 0.75]} rotation-y={s * 1.15} material={glass}>
          <boxGeometry args={[entranceW / 2 - 0.1, eh - 0.05, 0.04]} />
        </mesh>
      ))}
      {/* daylight outside */}
      <mesh position={[0, eh / 2, z + 2]} material={daylight}>
        <planeGeometry args={[entranceW + 6, eh + 3]} />
      </mesh>
    </group>
  );
}

/* ─── annex rooms: green rooms & kitchen ─────────────────────────────── */
function Room({ x0, x1, z0, z1, h, floor, wall, children, light = "#fff3e2" }: {
  x0: number; x1: number; z0: number; z1: number; h: number; floor: THREE.Material; wall: THREE.Material; children?: React.ReactNode; light?: string;
}) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  return (
    <group>
      <mesh position={[cx, 0.01, cz]} rotation-x={-Math.PI / 2} material={floor} receiveShadow>
        <planeGeometry args={[w, d]} />
      </mesh>
      <mesh position={[cx, h + 0.1, cz]} material={cream}>
        <boxGeometry args={[w, 0.2, d]} />
      </mesh>
      <mesh position={[cx, h - 0.02, cz]} material={lightPanel}>
        <boxGeometry args={[w * 0.5, 0.02, d * 0.4]} />
      </mesh>
      <pointLight position={[cx, h - 0.4, cz]} intensity={14} distance={12} decay={2} color={light} />
      {/* walls: far side + both ends (the hall wall with the door is shared) */}
      {x0 < 0 ? (
        <mesh position={[x0 - 0.15, h / 2, cz]} material={wall} receiveShadow><boxGeometry args={[0.3, h, d]} /></mesh>
      ) : (
        <mesh position={[x1 + 0.15, h / 2, cz]} material={wall} receiveShadow><boxGeometry args={[0.3, h, d]} /></mesh>
      )}
      <mesh position={[cx, h / 2, z0 - 0.15]} material={wall} receiveShadow><boxGeometry args={[w + 0.6, h, 0.3]} /></mesh>
      <mesh position={[cx, h / 2, z1 + 0.15]} material={wall} receiveShadow><boxGeometry args={[w + 0.6, h, 0.3]} /></mesh>
      {children}
    </group>
  );
}

function GreenRoom({ x0, x1, z0, z1, h }: { x0: number; x1: number; z0: number; z1: number; h: number }) {
  const outer = x0 < 0 ? x0 : x1;
  const dir = x0 < 0 ? 1 : -1; // from outer wall towards the hall
  const cz = (z0 + z1) / 2;
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: marbleTex([2, 2]), roughness: 0.25 }), []);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ map: panelTex([2, 1]), roughness: 0.7 }), []);
  const mirror = useMemo(() => new THREE.MeshStandardMaterial({ color: "#dfe7ec", metalness: 0.25, roughness: 0.06, emissive: "#c8d3da", emissiveIntensity: 0.25 }), []);
  const bulbs = Array.from({ length: 6 }, (_, i) => cz - 1.3 + (i * 2.6) / 5);
  return (
    <Room x0={x0} x1={x1} z0={z0} z1={z1} h={h} floor={floorMat} wall={wallMat}>
      {/* vanity + lit mirror on the outer wall */}
      <mesh position={[outer + dir * 0.3, 0.42, cz]} material={walnut} castShadow><boxGeometry args={[0.55, 0.84, 3]} /></mesh>
      <mesh position={[outer + dir * 0.04, 1.55, cz]} material={mirror}><boxGeometry args={[0.02, 1.1, 2.6]} /></mesh>
      {bulbs.map((z, i) => (
        <mesh key={i} position={[outer + dir * 0.08, 2.15, z]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#fff" emissive="#ffe3b0" emissiveIntensity={3} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[outer + dir * 0.03, 1.55, cz]} material={gold}><boxGeometry args={[0.03, 1.2, 2.72]} /></mesh>
      {[-0.8, 0.8].map((o) => (
        <group key={o} position={[outer + dir * 1.05, 0, cz + o]} rotation-y={dir > 0 ? -Math.PI / 2 : Math.PI / 2}>
          <mesh geometry={CHAIR_FRAME} material={gold} castShadow />
          <mesh geometry={CHAIR_PAD} material={velvet} castShadow />
        </group>
      ))}
      {/* sofa */}
      <group position={[(x0 + x1) / 2, 0, z0 + 0.55]}>
        <mesh position={[0, 0.25, 0]} material={cream} castShadow><boxGeometry args={[2.2, 0.5, 0.85]} /></mesh>
        <mesh position={[0, 0.65, -0.32]} material={cream} castShadow><boxGeometry args={[2.2, 0.6, 0.2]} /></mesh>
        <mesh position={[0.5, 0.56, 0]} castShadow><boxGeometry args={[0.45, 0.14, 0.4]} /><meshStandardMaterial color="#c9a25a" roughness={0.6} /></mesh>
      </group>
      {/* clothes rack + plant */}
      <group position={[(x0 + x1) / 2 + dir * 0.5, 0, z1 - 0.6]}>
        <mesh position={[0, 1.7, 0]} material={gold}><boxGeometry args={[1.6, 0.03, 0.03]} /></mesh>
        {[-0.8, 0.8].map((o) => (<mesh key={o} position={[o, 0.85, 0]} material={gold}><cylinderGeometry args={[0.015, 0.015, 1.7]} /></mesh>))}
        {[-0.5, -0.1, 0.3].map((o, i) => (
          <mesh key={o} position={[o, 1.15, 0]} castShadow>
            <boxGeometry args={[0.3, 1, 0.06]} />
            <meshStandardMaterial color={["#8c1a20", "#f2ece2", "#c9a25a"][i]} roughness={0.9} />
          </mesh>
        ))}
      </group>
      <mesh position={[outer + dir * 0.4, 0.5, z1 - 0.4]} castShadow>
        <icosahedronGeometry args={[0.38, 1]} />
        <meshStandardMaterial color="#4f7d3f" roughness={0.9} flatShading />
      </mesh>
    </Room>
  );
}

function Kitchen({ x0, x1, z0, z1, h }: { x0: number; x1: number; z0: number; z1: number; h: number }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: kitchenFloorTex([w / 0.6, d / 0.6]), roughness: 0.7 }), [w, d]);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tileTex([d / 1.2, h / 0.6]), roughness: 0.25 }), [d, h]);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ map: steelTex(), color: "#e4e8ee", metalness: 0.55, roughness: 0.3, envMapIntensity: 0.6 }), []);
  const burners: [number, number][] = [];
  for (let z = z0 + 0.8; z < z0 + d * 0.55; z += 0.55) burners.push([x1 - 0.4, z], [x1 - 0.85, z]);
  return (
    <Room x0={x0} x1={x1} z0={z0} z1={z1} h={h} floor={floorMat} wall={wallMat} light="#f4f8ff">
      {/* cooking line along the outer wall */}
      <mesh position={[x1 - 0.6, 0.45, z0 + d * 0.3]} material={steel} castShadow receiveShadow><boxGeometry args={[1.2, 0.9, d * 0.6 - 0.2]} /></mesh>
      {burners.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.92, z]} rotation-x={-Math.PI / 2}>
          <torusGeometry args={[0.13, 0.025, 6, 20]} />
          <meshStandardMaterial color="#222" emissive={i % 3 ? "#000" : "#ff5a1f"} emissiveIntensity={i % 3 ? 0 : 1.6} />
        </mesh>
      ))}
      {[[x1 - 0.55, z0 + 1.1], [x1 - 0.55, z0 + 2.2]].map(([x, z], i) => (
        <mesh key={`pot${i}`} position={[x, 1.1, z]} material={steel} castShadow><cylinderGeometry args={[0.25, 0.22, 0.35, 20]} /></mesh>
      ))}
      {/* exhaust hood */}
      <mesh position={[x1 - 0.65, h - 0.55, z0 + d * 0.3]} material={steel} castShadow><boxGeometry args={[1.3, 0.7, d * 0.6]} /></mesh>
      {/* prep island */}
      <group position={[cx - 0.3, 0, z0 + d * 0.5]}>
        <mesh position={[0, 0.88, 0]} material={steel} castShadow receiveShadow><boxGeometry args={[1.2, 0.06, Math.min(3.6, d * 0.45)]} /></mesh>
        <mesh position={[0, 0.3, 0]} material={steel}><boxGeometry args={[1.1, 0.04, Math.min(3.4, d * 0.42)]} /></mesh>
        {[-1, 1].flatMap((a) => [-1, 1].map((b) => (
          <mesh key={`${a}${b}`} position={[a * 0.55, 0.44, (b * Math.min(3.4, d * 0.42)) / 2]} material={steel}><boxGeometry args={[0.04, 0.88, 0.04]} /></mesh>
        )))}
        {[-0.8, 0, 0.8].map((o) => (
          <mesh key={o} position={[0.1, 0.95, o]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.03, 24]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
        ))}
      </group>
      {/* shelving with plate stacks */}
      <group position={[cx, 0, z1 - 0.3]}>
        {[0.5, 1.1, 1.7].map((y) => (
          <mesh key={y} position={[0, y, 0]} material={steel}><boxGeometry args={[w * 0.6, 0.04, 0.45]} /></mesh>
        ))}
        {[-1, 0, 1].flatMap((i) => [1.1, 1.7].map((y) => (
          <mesh key={`${i}${y}`} position={[i * w * 0.18, y + 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.2, 20]} />
            <meshStandardMaterial color="#f8f8f6" roughness={0.3} />
          </mesh>
        )))}
      </group>
      {/* walk-in fridge */}
      <mesh position={[x1 - 0.5, 1.05, z1 - 0.7]} material={steel} castShadow><boxGeometry args={[0.9, 2.1, 1.2]} /></mesh>
    </Room>
  );
}

/* ─── the hall ───────────────────────────────────────────────────────── */
export function HallScene({ zone, layout }: Props) {
  const spec = zone.hall!;
  const g = useMemo(() => hallGeometry(spec), [spec]);
  const { W, L, H, annexW, roomH } = g;
  const { zStart, zEnd } = useMemo(() => seating(zone, layout), [zone, layout]);

  const mats = useMemo(() => ({
    floor: new THREE.MeshStandardMaterial({ map: marbleTex([W / 2.4, L / 2.4]), roughness: 0.16, metalness: 0.02 }),
    carpet: new THREE.MeshStandardMaterial({ map: carpetTex([W / 3, (zEnd - zStart + 1) / 3]), roughness: 1 }),
    wall: new THREE.MeshStandardMaterial({ map: panelTex([L / 3.2, Math.max(1, H / 4)]), roughness: 0.7 }),
    wallShort: new THREE.MeshStandardMaterial({ map: panelTex([W / 3.2, Math.max(1, H / 4)]), roughness: 0.7 }),
  }), [W, L, H, zStart, zEnd]);

  const sideOpenings = (side: -1 | 1): Opening[] => {
    const o: Opening[] = g.green.filter((r) => r.side === side).map((r) => ({ c: r.door, w: 1.8, h: 2.5 }));
    if (side === 1) o.push({ c: (g.kitchen.z0 + g.kitchen.z1) / 2, w: 2, h: 2.5 });
    return o;
  };

  const chand = useMemo(() => {
    if (H <= 6) return [] as [number, number][];
    const o: [number, number][] = [];
    const z0 = -L / 2 + g.stageD + 6, z1 = L / 2 - Math.max(g.mezzD, 4) - 3;
    const n = Math.max(1, Math.floor((z1 - z0) / 12) + 1);
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? (z0 + z1) / 2 : z0 + (i * (z1 - z0)) / (n - 1);
      if (W > 20) { o.push([-W * 0.22, z]); o.push([W * 0.22, z]); } else o.push([0, z]);
    }
    return o;
  }, [H, L, W, g.stageD, g.mezzD]);


  return (
    <>
      <color attach="background" args={["#14100d"]} />
      <hemisphereLight args={["#fff1dd", "#3b2b20", 0.85]} />
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[W * 0.25, H * 3, L * 0.15]}
        intensity={1.25}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-Math.max(W, L) / 2 - 6}
        shadow-camera-right={Math.max(W, L) / 2 + 6}
        shadow-camera-top={Math.max(W, L) / 2 + 6}
        shadow-camera-bottom={-Math.max(W, L) / 2 - 6}
        shadow-camera-near={1}
        shadow-camera-far={H * 6}
      />
      <Environment resolution={128} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={3} color="#fff1d6" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 24, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ff6a5a" position={[0, 2, -12]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.6} color="#ffe2c0" position={[-10, 2, 0]} rotation-y={Math.PI / 2} scale={[20, 4, 1]} />
      </Environment>

      {/* floor + carpet + aisle runner */}
      <mesh rotation-x={-Math.PI / 2} material={mats.floor} receiveShadow>
        <planeGeometry args={[W, L]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, (zStart + zEnd) / 2]} material={mats.carpet} receiveShadow>
        <planeGeometry args={[W - 1.6, zEnd - zStart + 1]} />
      </mesh>
      {layout === "theatre" && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, (-L / 2 + g.stageD + L / 2) / 2 + 0.3]} receiveShadow>
          <planeGeometry args={[W > 12 ? 1.7 : 1.0, L - g.stageD - 0.8]} />
          <meshStandardMaterial color="#9b1218" roughness={0.95} />
        </mesh>
      )}

      {/* walls */}
      <Wall axis="z" at={-W / 2 - 0.15} from={-L / 2} to={L / 2} H={H} openings={sideOpenings(-1)} mat={mats.wall} />
      <Wall axis="z" at={W / 2 + 0.15} from={-L / 2} to={L / 2} H={H} openings={sideOpenings(1)} mat={mats.wall} />
      <Wall axis="x" at={-L / 2 - 0.15} from={-W / 2 - 0.3} to={W / 2 + 0.3} H={H} mat={mats.wallShort} />
      <Wall axis="x" at={L / 2 + 0.15} from={-W / 2 - 0.3} to={W / 2 + 0.3} H={H} openings={[{ c: 0, w: g.entranceW, h: Math.min(3.6, H - 0.5) }]} mat={mats.wallShort} />
      {/* skirting + gold crown trim */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (W / 2 - 0.01), 0.09, 0]} material={walnut}><boxGeometry args={[0.04, 0.18, L]} /></mesh>
          <mesh position={[s * (W / 2 - 0.01), H - 0.7, 0]} material={gold}><boxGeometry args={[0.05, 0.08, L]} /></mesh>
        </group>
      ))}
      {/* pilasters + sconces along the long walls */}
      {H > 5 &&
        Array.from({ length: Math.floor(L / 7) }, (_, i) => -L / 2 + 7 * (i + 1)).flatMap((z) =>
          [-1, 1].map((s) => (
            <group key={`${s}${z}`} position={[s * (W / 2 - 0.2), 0, z]}>
              <mesh position={[0, H / 2, 0]} material={cream} castShadow><boxGeometry args={[0.4, H, 0.6]} /></mesh>
              <mesh position={[-s * 0.25, 3.2, 0]}>
                <sphereGeometry args={[0.13, 12, 10]} />
                <meshStandardMaterial color="#fff" emissive="#ffd894" emissiveIntensity={2.4} toneMapped={false} />
              </mesh>
            </group>
          ))
        )}

      <Ceiling W={W} L={L} H={H} />
      <Chandeliers pts={chand} H={H} />
      <Stage zone={zone} g={g} />
      <Mezzanine g={g} />
      <Entrance g={g} />
      <Seating key={layout} zone={zone} layout={layout} />

      {g.green.map((r, i) => (
        <GreenRoom
          key={i}
          x0={r.side < 0 ? -W / 2 - 0.3 - annexW : W / 2 + 0.3}
          x1={r.side < 0 ? -W / 2 - 0.3 : W / 2 + 0.3 + annexW}
          z0={r.z0}
          z1={r.z1}
          h={roomH}
        />
      ))}
      <Kitchen x0={W / 2 + 0.3} x1={W / 2 + 0.3 + annexW} z0={g.kitchen.z0} z1={g.kitchen.z1} h={roomH} />

    </>
  );
}

/** Where the red hotspot pins sit inside a hall (drawn as HTML by the parent). */
export function hallAnchors(zone: Zone) {
  const spec = zone.hall!;
  const g = hallGeometry(spec);
  const { W, L, H, annexW } = g;
  const pins: { id: Spot; pos: [number, number, number]; label: string }[] = [
    { id: "stage", pos: [0, g.stageH + 2.4, -L / 2 + g.stageD * 0.6], label: "Stage" },
    ...(g.green.length ? [{ id: "green" as Spot, pos: [-W / 2 - annexW / 2, 2.4, (g.green[0].z0 + g.green[0].z1) / 2] as [number, number, number], label: g.green.length > 1 ? "Green rooms" : "Green room" }] : []),
    { id: "kitchen", pos: [W / 2 + annexW / 2, 2.4, (g.kitchen.z0 + g.kitchen.z1) / 2], label: spec.kitchen ? "Kitchen" : "Catering kitchen" },
    ...(g.mezzD ? [{ id: "mezzanine" as Spot, pos: [0, g.mezzY + 1.6, L / 2 - g.mezzD / 2] as [number, number, number], label: "Mezzanine" }] : []),
    { id: "guest", pos: [0, Math.min(4.4, H - 0.6), L / 2 - 1], label: "Entrance" },
  ];
  return pins;
}
