"use client";
/**
 * Inside Expo Village — one huge single-roof exhibition floor: vaulted fabric roof with steel ribs,
 * rows of shell-scheme booths, a main stage, a food court and the glass entrance.
 * Everything repeated (booths, ribs, tables) is instanced, so it stays light on the GPU — no
 * shadows, no photos.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Environment, Lightformer } from "@react-three/drei";
import type { Pose, Spot } from "./geometry";
import { ledTex, signTex, tileTex } from "./textures";

/* ─── layout (metres) ────────────────────────────────────────────────── */
const W = 110; // east–west
const L = 96; // north–south (entrance on the south / +z side)
const WALL_H = 8;
const RISE = 9; // vault height above the walls
const BOOTH = 3; // booth module 3 × 3 m
const AISLE_X = 6; // main aisle half-width
const STAGE_D = 9;
const FOOD = { x0: W / 2 - 26, x1: W / 2 - 3, z0: L / 2 - 24, z1: L / 2 - 4 };

type Booth = { x: number; z: number; face: 1 | -1; seg: number; last: boolean };

function boothLayout() {
  const booths: Booth[] = [];
  const aisles: number[] = [];
  const zStart = -L / 2 + STAGE_D + 8;
  const zEnd = L / 2 - 12;
  const pitch = BOOTH * 2 + 4; // back-to-back booths + 4 m aisle
  let seg = 0;
  for (let z0 = zStart; z0 + BOOTH * 2 <= zEnd; z0 += pitch) {
    aisles.push(z0 + BOOTH * 2 + 2);
    for (const side of [-1, 1] as const) {
      // two runs of 6 booths on each side of the main aisle, 4 m cross-aisle between them
      for (let run = 0; run < 2; run++) {
        const xr = AISLE_X + run * (BOOTH * 6 + 4);
        seg++;
        for (let i = 0; i < 6; i++) {
          const x = side * (xr + BOOTH * i + BOOTH / 2);
          for (const face of [-1, 1] as const) {
            const z = z0 + (face === -1 ? BOOTH / 2 : BOOTH * 1.5);
            const inFood = x > FOOD.x0 - 2 && z > FOOD.z0 - 2;
            if (inFood || Math.abs(x) > W / 2 - 3) continue;
            booths.push({ x, z, face, seg, last: i === 5 });
          }
        }
      }
    }
  }
  return { booths, aisles };
}

const LAYOUT = boothLayout();

export function expoPose(spot: Spot): Pose {
  const a = LAYOUT.aisles[1] ?? 0;
  switch (spot) {
    case "stage":
      return { pos: [0, 2.2, -L / 2 + STAGE_D + 22], target: [0, 3.6, -L / 2 + 2] };
    case "booths":
      return { pos: [-AISLE_X - 1, 1.7, a], target: [-W / 2, 1.2, a - 12] };
    case "food":
      return { pos: [FOOD.x0 - 4, 2.2, FOOD.z1 - 2], target: [FOOD.x1, 0.6, FOOD.z0] };
    case "guest":
      return { pos: [0, 1.7, L / 2 - 2], target: [0, 2.2, -L / 2] };
    default:
      return { pos: [-W / 2 + 6, 12, L / 2 - 6], target: [W * 0.06, 0, -L * 0.12] };
  }
}

export const EXPO_SPOTS: Spot[] = ["overview", "booths", "stage", "food", "guest"];

export const expoBounds = (): [[number, number, number], [number, number, number]] => [
  [-W / 2 + 1, 0.5, -L / 2 + 1],
  [W / 2 - 1, WALL_H + RISE * 0.55, L / 2 - 1],
];

/** where the camera starts when you walk in through the doors */
export const expoEntry = (): Pose => ({ pos: [0, 1.7, L / 2 - 1], target: [0, 2, -L / 2] });

export function expoAnchors() {
  const a = LAYOUT.aisles[1] ?? 0;
  return [
    { id: "booths" as Spot, pos: [-W * 0.28, 4, a] as [number, number, number], label: "Exhibition booths" },
    { id: "stage" as Spot, pos: [0, 8.5, -L / 2 + 3] as [number, number, number], label: "Main stage" },
    { id: "food" as Spot, pos: [(FOOD.x0 + FOOD.x1) / 2, 4, (FOOD.z0 + FOOD.z1) / 2] as [number, number, number], label: "Food court" },
    { id: "guest" as Spot, pos: [0, 5.2, L / 2 - 1.5] as [number, number, number], label: "Entrance" },
  ];
}

/* ─── materials ──────────────────────────────────────────────────────── */
const white = new THREE.MeshStandardMaterial({ color: "#f6f6f4", roughness: 0.6 });
const steel = new THREE.MeshStandardMaterial({ color: "#b9bec6", metalness: 0.7, roughness: 0.35 });
const fabric = new THREE.MeshStandardMaterial({ color: "#fbfaf7", emissive: "#fffaf0", emissiveIntensity: 0.6, roughness: 0.9, side: THREE.DoubleSide });
const dark = new THREE.MeshStandardMaterial({ color: "#1d1f24", roughness: 0.5 });
const red = new THREE.MeshStandardMaterial({ color: "#d9161c", roughness: 0.45 });
const chairRed = new THREE.MeshStandardMaterial({ color: "#8c1a20", roughness: 0.8 });
const daylight = new THREE.MeshBasicMaterial({ color: "#fbf7ee", toneMapped: false });
const glass = new THREE.MeshStandardMaterial({ color: "#d4ecf7", transparent: true, opacity: 0.25, roughness: 0.05 });

const BRAND = ["#EB2127", "#1f5fbf", "#0f9d6b", "#f2a81d", "#6c3fc4", "#15171C", "#00a3c4", "#e2552b"];
const CARPET = ["#3a3f4a", "#5a2a2e", "#28405e", "#3d4d3a", "#4a4a4a"];

/* ─── booths (instanced) ─────────────────────────────────────────────── */
function Booths() {
  const { booths } = LAYOUT;
  const back = useRef<THREE.InstancedMesh>(null);
  const side = useRef<THREE.InstancedMesh>(null);
  const fascia = useRef<THREE.InstancedMesh>(null);
  const carpet = useRef<THREE.InstancedMesh>(null);
  const counter = useRef<THREE.InstancedMesh>(null);
  const poster = useRef<THREE.InstancedMesh>(null);
  const stand = useRef<THREE.InstancedMesh>(null);
  const sides = useMemo(() => {
    const s: { x: number; z: number }[] = [];
    for (const b of booths) {
      s.push({ x: b.x - BOOTH / 2, z: b.z });
      if (b.last || !booths.some((o) => o.z === b.z && Math.abs(o.x - (b.x + BOOTH)) < 0.01)) s.push({ x: b.x + BOOTH / 2, z: b.z });
    }
    return s;
  }, [booths]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    booths.forEach((b, i) => {
      // the back wall sits on the far side from the aisle the booth faces
      const bz = b.z - b.face * (BOOTH / 2 - 0.04);
      m.makeTranslation(b.x, 1.25, bz);
      back.current!.setMatrixAt(i, m);
      m.makeTranslation(b.x, 2.65, b.z + b.face * (BOOTH / 2 - 0.03));
      fascia.current!.setMatrixAt(i, m);
      fascia.current!.setColorAt(i, c.set(BRAND[(i * 7 + b.seg) % BRAND.length]));
      m.makeTranslation(b.x, 0.03, b.z);
      carpet.current!.setMatrixAt(i, m);
      carpet.current!.setColorAt(i, c.set(CARPET[(i + b.seg) % CARPET.length]));
      m.makeTranslation(b.x + ((i % 3) - 1) * 0.6, 0.5, b.z + b.face * 0.7);
      counter.current!.setMatrixAt(i, m);
      m.makeTranslation(b.x, 1.6, bz + b.face * 0.06);
      poster.current!.setMatrixAt(i, m);
      poster.current!.setColorAt(i, c.set(BRAND[(i * 3 + 2) % BRAND.length]).lerp(new THREE.Color("#ffffff"), 0.15));
      // roll-up banner at the front corner — what you notice walking down an aisle
      m.makeTranslation(b.x + BOOTH / 2 - 0.45, 1, b.z + b.face * (BOOTH / 2 - 0.35));
      stand.current!.setMatrixAt(i, m);
      stand.current!.setColorAt(i, c.set(BRAND[(i * 5 + 1) % BRAND.length]));
    });
    sides.forEach((s, i) => {
      m.makeTranslation(s.x, 1.25, s.z);
      side.current!.setMatrixAt(i, m);
    });
    for (const r of [back, side, fascia, carpet, counter, poster, stand]) {
      r.current!.instanceMatrix.needsUpdate = true;
      if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true;
    }
  }, [booths, sides]);

  return (
    <group>
      <instancedMesh ref={back} args={[undefined, white, booths.length]}>
        <boxGeometry args={[BOOTH, 2.5, 0.06]} />
      </instancedMesh>
      <instancedMesh ref={side} args={[undefined, white, sides.length]}>
        <boxGeometry args={[0.05, 2.5, BOOTH]} />
      </instancedMesh>
      <instancedMesh ref={fascia} args={[undefined, undefined, booths.length]}>
        <boxGeometry args={[BOOTH, 0.32, 0.05]} />
        <meshStandardMaterial roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={carpet} args={[undefined, undefined, booths.length]}>
        <boxGeometry args={[BOOTH - 0.05, 0.04, BOOTH - 0.05]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <instancedMesh ref={counter} args={[undefined, white, booths.length]}>
        <boxGeometry args={[1.1, 1, 0.5]} />
      </instancedMesh>
      <instancedMesh ref={stand} args={[undefined, undefined, booths.length]}>
        <boxGeometry args={[0.8, 2, 0.04]} />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={poster} args={[undefined, undefined, booths.length]}>
        <boxGeometry args={[1.6, 1.1, 0.02]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ─── roof: vaulted fabric + steel ribs ──────────────────────────────── */
function Roof() {
  const rib = useMemo(() => {
    const pts = Array.from({ length: 33 }, (_, i) => {
      const t = (i / 32) * Math.PI;
      return new THREE.Vector3(0, WALL_H + RISE * Math.sin(t), (L / 2) * Math.cos(t));
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.22, 6, false);
  }, []);
  const ribs = useRef<THREE.InstancedMesh>(null);
  const N = 12;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      m.makeTranslation(-W / 2 + (W / (N - 1)) * i, 0, 0);
      ribs.current!.setMatrixAt(i, m);
    }
    ribs.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group>
      {/* half-cylinder: axis along x, spans the full depth, RISE high */}
      <group position={[0, WALL_H, 0]} scale={[1, RISE, L / 2]}>
        <mesh rotation-z={Math.PI / 2} material={fabric}>
          <cylinderGeometry args={[1, 1, W, 48, 1, true, 0, Math.PI]} />
        </mesh>
      </group>
      {/* gable ends */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2), WALL_H, 0]} rotation-y={s * -Math.PI / 2} scale={[L / 2, RISE, 1]} material={fabric}>
          <circleGeometry args={[1, 48, 0, Math.PI]} />
        </mesh>
      ))}
      <instancedMesh ref={ribs} args={[rib, steel, N]} />
      {/* rows of high-bay lights */}
      {[-L * 0.3, -L * 0.1, L * 0.1, L * 0.3].map((z) => (
        <mesh key={z} position={[0, WALL_H + RISE * 0.82, z]}>
          <boxGeometry args={[W * 0.8, 0.12, 0.5]} />
          <meshStandardMaterial color="#ffffff" emissive="#fff6e6" emissiveIntensity={2} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ─── walls, stage, food court, entrance ─────────────────────────────── */
function Shell() {
  const floor = useMemo(() => {
    const t = tileTex([W / 6, L / 6]);
    return new THREE.MeshStandardMaterial({ map: t, color: "#d9dcdf", roughness: 0.32, metalness: 0.05 });
  }, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} material={floor}>
        <planeGeometry args={[W, L]} />
      </mesh>
      {/* red main aisle carpet */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 4]}>
        <planeGeometry args={[AISLE_X * 1.2, L - STAGE_D - 6]} />
        <meshStandardMaterial color="#a3161b" roughness={1} />
      </mesh>
      {/* walls */}
      <mesh position={[0, WALL_H / 2, -L / 2]} material={white}><boxGeometry args={[W, WALL_H, 0.3]} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2), WALL_H / 2, 0]} material={white}><boxGeometry args={[0.3, WALL_H, L]} /></mesh>
      ))}
      {/* south wall with a wide glass entrance */}
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * (W / 4 + 5), WALL_H / 2, L / 2]} material={white}><boxGeometry args={[W / 2 - 10, WALL_H, 0.3]} /></mesh>
      ))}
      <mesh position={[0, WALL_H - 1.5, L / 2]} material={white}><boxGeometry args={[20, 3, 0.3]} /></mesh>
      <mesh position={[0, 3.25, L / 2]} material={glass}><boxGeometry args={[20, 6.5, 0.06]} /></mesh>
      <mesh position={[0, 3.5, L / 2 + 3]} material={daylight}><planeGeometry args={[26, 9]} /></mesh>
      {/* red band round the walls */}
      <mesh position={[0, WALL_H - 0.3, -L / 2 + 0.17]} material={red}><boxGeometry args={[W, 0.4, 0.05]} /></mesh>
    </group>
  );
}

function Stage() {
  const led = useMemo(() => new THREE.MeshBasicMaterial({ map: ledTex("Expo Village"), toneMapped: false }), []);
  const z = -L / 2;
  return (
    <group>
      <mesh position={[0, 0.5, z + STAGE_D / 2]} material={dark}><boxGeometry args={[26, 1, STAGE_D]} /></mesh>
      <mesh position={[0, 1.02, z + STAGE_D - 0.2]} material={red}><boxGeometry args={[26, 0.06, 0.4]} /></mesh>
      <mesh position={[0, 5, z + 0.6]} material={led}><planeGeometry args={[18, 9]} /></mesh>
      <mesh position={[0, 5, z + 0.5]} material={dark}><boxGeometry args={[18.6, 9.6, 0.15]} /></mesh>
      {/* truss */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 12, 4.5, z + 2]} material={steel}><boxGeometry args={[0.4, 9, 0.4]} /></mesh>
      ))}
      <mesh position={[0, 9.1, z + 2]} material={steel}><boxGeometry args={[24.4, 0.4, 0.4]} /></mesh>
      {/* audience chairs (simple rows) */}
      <StageChairs />
    </group>
  );
}

function StageChairs() {
  const pts = useMemo(() => {
    const p: [number, number][] = [];
    for (let r = 0; r < 5; r++) for (let i = -9; i <= 9; i++) if (Math.abs(i) > 1) p.push([i * 0.7, -L / 2 + STAGE_D + 4 + r * 1.1]);
    return p;
  }, []);
  const seat = useRef<THREE.InstancedMesh>(null);
  const back = useRef<THREE.InstancedMesh>(null);
  const leg = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pts.forEach(([x, z], i) => {
      m.makeTranslation(x, 0.46, z); seat.current!.setMatrixAt(i, m);
      m.makeTranslation(x, 0.78, z + 0.22); back.current!.setMatrixAt(i, m);
      m.makeTranslation(x, 0.22, z); leg.current!.setMatrixAt(i, m);
    });
    for (const r of [seat, back, leg]) r.current!.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return (
    <group>
      <instancedMesh ref={seat} args={[undefined, chairRed, pts.length]}><boxGeometry args={[0.48, 0.08, 0.46]} /></instancedMesh>
      <instancedMesh ref={back} args={[undefined, chairRed, pts.length]}><boxGeometry args={[0.48, 0.6, 0.06]} /></instancedMesh>
      <instancedMesh ref={leg} args={[undefined, steel, pts.length]}><boxGeometry args={[0.4, 0.44, 0.04]} /></instancedMesh>
    </group>
  );
}

function FoodCourt() {
  const tables = useMemo(() => {
    const t: [number, number][] = [];
    for (let x = FOOD.x0 + 3; x < FOOD.x1 - 1; x += 3.6) for (let z = FOOD.z0 + 6; z < FOOD.z1 - 1; z += 3.6) t.push([x, z]);
    return t;
  }, []);
  const top = useRef<THREE.InstancedMesh>(null);
  const seat = useRef<THREE.InstancedMesh>(null);
  const post = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    tables.forEach(([x, z], i) => {
      m.makeTranslation(x, 0.74, z);
      top.current!.setMatrixAt(i, m);
      m.makeTranslation(x, 0.37, z);
      post.current!.setMatrixAt(i, m);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        m.makeTranslation(x + Math.cos(a) * 0.85, 0.23, z + Math.sin(a) * 0.85);
        seat.current!.setMatrixAt(i * 4 + k, m);
      }
    });
    top.current!.instanceMatrix.needsUpdate = true;
    seat.current!.instanceMatrix.needsUpdate = true;
    post.current!.instanceMatrix.needsUpdate = true;
  }, [tables]);
  const sign = useMemo(() => new THREE.MeshBasicMaterial({ map: signTex("FOOD COURT"), toneMapped: false }), []);
  const cx = (FOOD.x0 + FOOD.x1) / 2;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0.012, (FOOD.z0 + FOOD.z1) / 2]}>
        <planeGeometry args={[FOOD.x1 - FOOD.x0, FOOD.z1 - FOOD.z0]} />
        <meshStandardMaterial color="#b98a5e" roughness={0.7} />
      </mesh>
      {/* food stalls along the back */}
      {Array.from({ length: 5 }, (_, i) => {
        const x = FOOD.x0 + 2.5 + i * ((FOOD.x1 - FOOD.x0 - 5) / 4);
        return (
          <group key={i} position={[x, 0, FOOD.z0 + 1.6]}>
            <mesh position={[0, 0.55, 0]} material={white}><boxGeometry args={[3.6, 1.1, 1.2]} /></mesh>
            <mesh position={[0, 2.9, -0.5]}><boxGeometry args={[3.8, 0.6, 0.1]} /><meshStandardMaterial color={BRAND[(i + 3) % BRAND.length]} roughness={0.4} /></mesh>
            <mesh position={[0, 1.8, -0.6]} material={white}><boxGeometry args={[3.8, 2.6, 0.1]} /></mesh>
          </group>
        );
      })}
      <mesh position={[cx, 4.4, FOOD.z0 + 1]} material={sign}><planeGeometry args={[8, 2]} /></mesh>
      <instancedMesh ref={top} args={[undefined, white, tables.length]}>
        <cylinderGeometry args={[0.6, 0.6, 0.05, 24]} />
      </instancedMesh>
      <instancedMesh ref={post} args={[undefined, steel, tables.length]}>
        <cylinderGeometry args={[0.05, 0.25, 0.74, 12]} />
      </instancedMesh>
      <instancedMesh ref={seat} args={[undefined, red, tables.length * 4]}>
        <cylinderGeometry args={[0.2, 0.2, 0.46, 12]} />
      </instancedMesh>
    </group>
  );
}

/** Big hanging banners over the main aisle. */
function Banners() {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: signTex("EXPO VILLAGE", "ICCB · BASHUNDHARA"), toneMapped: false, side: THREE.DoubleSide }), []);
  return (
    <group>
      {[-L * 0.2, L * 0.15].map((z) => (
        <mesh key={z} position={[0, 10.5, z]} material={mat}><planeGeometry args={[12, 3]} /></mesh>
      ))}
    </group>
  );
}

export function ExpoScene() {
  return (
    <>
      <color attach="background" args={["#e9ecef"]} />
      <hemisphereLight args={["#ffffff", "#9a958c", 1.25]} />
      <ambientLight intensity={0.2} />
      <directionalLight position={[30, 60, 20]} intensity={1.1} color="#fff6ea" />
      <Environment resolution={64} environmentIntensity={0.5}>
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, 15, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} />
        <Lightformer form="rect" intensity={1} color="#ff6a5a" position={[0, 4, -40]} scale={[20, 8, 1]} />
      </Environment>
      <Shell />
      <Roof />
      <Booths />
      <Stage />
      <FoodCourt />
      <Banners />
    </>
  );
}
