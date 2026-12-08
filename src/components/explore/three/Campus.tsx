"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { Sky, Environment, Lightformer } from "@react-three/drei";
import { ZONES, type Zone } from "@/data/explore";
import { M, toWorld, zoneBox, entranceDir } from "./geometry";
import { asphaltTex, facadeTex, grassTex, pavingTex, signTex } from "./textures";

type Props = {
  hovered: string | null;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
};

const rect = (x: number, y: number, w: number, d: number) => {
  const [x0, z0] = toWorld(x, y);
  return { cx: x0 + (w * M) / 2, cz: z0 + (d * M) / 2, sx: w * M, sz: d * M };
};

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/* ─── ground ─────────────────────────────────────────────────────────── */
function Ground() {
  const road = (x: number, y: number, w: number, d: number, k: string) => {
    const r = rect(x, y, w, d);
    return (
      <mesh key={k} position={[r.cx, 0.12, r.cz]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[r.sx, r.sz]} />
        <meshStandardMaterial map={asphaltTex([r.sx / 12, r.sz / 12])} roughness={0.92} />
      </mesh>
    );
  };
  const lawn = (x: number, y: number, w: number, d: number, k: string) => {
    const r = rect(x, y, w, d);
    return (
      <mesh key={k} position={[r.cx, 0.19, r.cz]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[r.sx, r.sz]} />
        <meshStandardMaterial map={grassTex([r.sx / 8, r.sz / 8])} roughness={1} />
      </mesh>
    );
  };
  const campus = rect(0, 0, 142, 82);
  const hw = rect(-60, 84, 262, 9);
  return (
    <group>
      {/* surrounding land */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[3000, 3000]} />
        <meshStandardMaterial color="#9fb07f" roughness={1} />
      </mesh>
      {/* campus paving */}
      <mesh rotation-x={-Math.PI / 2} position={[campus.cx, 0.05, campus.cz]} receiveShadow>
        <planeGeometry args={[campus.sx, campus.sz]} />
        <meshStandardMaterial map={pavingTex([campus.sx / 6, campus.sz / 6])} roughness={0.85} />
      </mesh>
      {/* 300 ft highway with lane markings */}
      <mesh rotation-x={-Math.PI / 2} position={[hw.cx, 0.1, hw.cz]} receiveShadow>
        <planeGeometry args={[hw.sx, hw.sz]} />
        <meshStandardMaterial map={asphaltTex([hw.sx / 12, hw.sz / 12])} roughness={0.9} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation-x={-Math.PI / 2} position={[hw.cx, 0.17, hw.cz + s * hw.sz * 0.22]}>
          <planeGeometry args={[hw.sx, 0.25]} />
          <meshBasicMaterial color="#f2f2f2" />
        </mesh>
      ))}
      <mesh position={[hw.cx, 0.45, hw.cz]} castShadow receiveShadow>
        <boxGeometry args={[hw.sx, 0.9, 1.2]} />
        <meshStandardMaterial color="#c9c6bd" roughness={0.8} />
      </mesh>
      {road(65, 16, 10, 66, "blvd")}
      {road(44, 45.5, 62, 4, "cross")}
      {road(102, 2, 4, 80, "east")}
      {road(44, 2, 4, 74, "west")}
      {road(2, 72, 63, 4, "expo-front")}
      {road(2, 32, 42, 3, "expo-link")}
      {road(62, 78, 16, 7, "gate-road")}
      {lawn(76, 49.5, 26, 26, "l1")}
      {lawn(76, 18, 26, 27.5, "l2")}
      {lawn(48, 18, 17, 27.5, "l3")}
      {lawn(48, 49.5, 17, 26, "l4")}
      {lawn(48, 3, 54, 13, "l5")}
      {lawn(50, 77, 12, 5, "l6")}
      {lawn(78, 77, 24, 5, "l7")}
      {/* central fountain plaza in front of Noboratri */}
      <Fountain x={70} y={20} />
      <FlowerBeds />
    </group>
  );
}

function Fountain({ x, y }: { x: number; y: number }) {
  const [wx, wz] = toWorld(x, y);
  return (
    <group position={[wx, 0, wz]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[7, 7.4, 0.6, 48]} />
        <meshStandardMaterial color="#e8e4dc" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[6.4, 6.4, 0.1, 48]} />
        <meshStandardMaterial color="#5f9fc4" roughness={0.05} metalness={0.2} />
      </mesh>
      <mesh position={[0, 2.2, 0]}>
        <coneGeometry args={[0.9, 3.4, 20, 1, true]} />
        <meshStandardMaterial color="#d9f0ff" transparent opacity={0.55} roughness={0.1} />
      </mesh>
    </group>
  );
}

function FlowerBeds() {
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => {
        const [x, z] = toWorld(89 + i * 2.4, 30);
        return (
          <mesh key={i} position={[x, 0.35, z]} castShadow>
            <sphereGeometry args={[2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={i % 2 ? "#e8606a" : "#f4b6c0"} roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}

/* ─── trees, lamps, cars (instanced for speed) ────────────────────────── */
function Trees() {
  const pts = useMemo(() => {
    const out: [number, number, number][] = [];
    const r = rng(5);
    for (let y = 20; y < 78; y += 4.2) { out.push([63.6, y, 0.9]); out.push([76.4, y, 0.9]); }
    for (let x = -2; x < 144; x += 4.4) if (x < 61 || x > 79) out.push([x, 82.6, 1.05]);
    for (let y = 2; y < 82; y += 5) { out.push([-1.5, y, 1.1]); out.push([143.5, y, 1.1]); }
    [[92, 52], [96, 60], [99, 69], [91, 72], [50, 44], [55, 43], [61, 44], [97, 20], [100, 26], [52, 6], [99, 8], [94, 12], [86, 46], [58, 9], [64, 4], [82, 4], [88, 8], [52, 60], [51, 70], [93, 64]].forEach(([x, y]) =>
      out.push([x, y, 1.2 + r() * 0.5])
    );
    return out;
  }, []);
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const r = rng(9);
    pts.forEach(([x, y, s], i) => {
      const [wx, wz] = toWorld(x, y);
      const sc = s * (0.85 + r() * 0.3);
      m.compose(new THREE.Vector3(wx, 1.6 * sc, wz), new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
      trunk.current!.setMatrixAt(i, m);
      m.compose(
        new THREE.Vector3(wx, 4.6 * sc, wz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)),
        new THREE.Vector3(sc * 1.05, sc * (0.9 + r() * 0.3), sc * 1.05)
      );
      crown.current!.setMatrixAt(i, m);
      crown.current!.setColorAt(i, c.setHSL(0.26 + r() * 0.06, 0.38 + r() * 0.15, 0.3 + r() * 0.1));
    });
    trunk.current!.instanceMatrix.needsUpdate = true;
    crown.current!.instanceMatrix.needsUpdate = true;
    if (crown.current!.instanceColor) crown.current!.instanceColor.needsUpdate = true;
  }, [pts]);
  return (
    <group>
      <instancedMesh ref={trunk} args={[undefined, undefined, pts.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 3.2, 6]} />
        <meshStandardMaterial color="#6b4f3a" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, pts.length]} castShadow receiveShadow>
        <icosahedronGeometry args={[2.9, 1]} />
        <meshStandardMaterial roughness={0.95} flatShading />
      </instancedMesh>
    </group>
  );
}

function Lamps() {
  const pts = useMemo(() => {
    const o: [number, number][] = [];
    for (let y = 22; y < 80; y += 8.4) { o.push([65.6, y]); o.push([74.4, y]); }
    return o;
  }, []);
  const pole = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pts.forEach(([x, y], i) => {
      const [wx, wz] = toWorld(x, y);
      m.makeTranslation(wx, 3.5, wz);
      pole.current!.setMatrixAt(i, m);
      m.makeTranslation(wx, 7.1, wz);
      head.current!.setMatrixAt(i, m);
    });
    pole.current!.instanceMatrix.needsUpdate = true;
    head.current!.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return (
    <group>
      <instancedMesh ref={pole} args={[undefined, undefined, pts.length]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 7, 6]} />
        <meshStandardMaterial color="#2c2f33" metalness={0.6} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, pts.length]}>
        <sphereGeometry args={[0.35, 10, 8]} />
        <meshStandardMaterial color="#fff6e0" emissive="#ffe7b0" emissiveIntensity={0.6} />
      </instancedMesh>
    </group>
  );
}

const CAR_COLORS = ["#e9ebee", "#b9bec5", "#24272b", "#8d939b", "#7c1d22", "#f4f4f2", "#33465c", "#c6c2b8", "#1d1f22"];

const LOTS = ZONES.filter((z) => z.category === "parking");

function ParkingLots({ hovered, onHover }: { hovered: string | null; onHover: Props["onHover"] }) {
  const lots = LOTS;
  const { cars, lines } = useMemo(() => {
    const r = rng(7);
    const cars: { x: number; z: number; rot: number; c: string }[] = [];
    const lines: { x: number; z: number; len: number }[] = [];
    lots.forEach((z) => {
      const b = zoneBox(z);
      const x0 = b.cx - b.sx / 2 + 3, x1 = b.cx + b.sx / 2 - 3;
      for (let rz = b.cz - b.sz / 2 + 5; rz < b.cz + b.sz / 2 - 4; rz += 16) {
        for (const side of [-1, 1]) {
          const zz = rz + side * 2.9;
          for (let x = x0; x < x1; x += 2.6) {
            lines.push({ x, z: zz, len: 5.2 });
            if (r() < 0.38) cars.push({ x: x + 1.3, z: zz, rot: side > 0 ? 0 : Math.PI, c: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] });
          }
        }
      }
    });
    return { cars, lines };
  }, [lots]);

  const body = useRef<THREE.InstancedMesh>(null);
  const cabin = useRef<THREE.InstancedMesh>(null);
  const line = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    const one = new THREE.Vector3(1, 1, 1);
    cars.forEach((car, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), car.rot);
      m.compose(new THREE.Vector3(car.x, 0.62, car.z), q, one);
      body.current!.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(car.x, 1.25, car.z + (car.rot ? 0.25 : -0.25)), q, one);
      cabin.current!.setMatrixAt(i, m);
      body.current!.setColorAt(i, c.set(car.c));
    });
    lines.forEach((l, i) => {
      m.makeTranslation(l.x, 0.22, l.z);
      line.current!.setMatrixAt(i, m);
    });
    [body, cabin, line].forEach((r) => (r.current!.instanceMatrix.needsUpdate = true));
    if (body.current!.instanceColor) body.current!.instanceColor.needsUpdate = true;
  }, [cars, lines]);

  return (
    <group>
      {lots.map((z) => {
        const b = zoneBox(z);
        const hot = hovered === z.id;
        return (
          <mesh
            key={z.id}
            position={[b.cx, 0.14, b.cz]}
            rotation-x={-Math.PI / 2}
            receiveShadow
            onPointerOver={(e) => { e.stopPropagation(); onHover(z.id); }}
            onPointerOut={() => onHover(null)}
          >
            <planeGeometry args={[b.sx, b.sz]} />
            <meshStandardMaterial map={asphaltTex([b.sx / 12, b.sz / 12])} color={hot ? "#ffd9da" : "#ffffff"} roughness={0.9} />
          </mesh>
        );
      })}
      <instancedMesh ref={line} args={[undefined, undefined, lines.length]}>
        <boxGeometry args={[0.12, 0.02, 5.2]} />
        <meshBasicMaterial color="#e9e9e9" />
      </instancedMesh>
      <instancedMesh ref={body} args={[undefined, undefined, cars.length]} castShadow>
        <boxGeometry args={[1.85, 0.75, 4.4]} />
        <meshStandardMaterial metalness={0.55} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={cabin} args={[undefined, undefined, cars.length]} castShadow>
        <boxGeometry args={[1.6, 0.6, 2.3]} />
        <meshStandardMaterial color="#1c2630" metalness={0.7} roughness={0.12} />
      </instancedMesh>
    </group>
  );
}

/* ─── buildings ──────────────────────────────────────────────────────── */
const glassMat = new THREE.MeshStandardMaterial({ color: "#26394a", metalness: 0.85, roughness: 0.08, envMapIntensity: 1.4 });
const plinthMat = new THREE.MeshStandardMaterial({ color: "#bdb6aa", roughness: 0.8 });
const parapetMat = new THREE.MeshStandardMaterial({ color: "#e4dfd6", roughness: 0.7 });
const redMat = new THREE.MeshStandardMaterial({ color: "#d9161c", roughness: 0.45, metalness: 0.1 });
const steelMat = new THREE.MeshStandardMaterial({ color: "#9aa0a6", roughness: 0.4, metalness: 0.7 });

function useBuildingHandlers(z: Zone, onHover: Props["onHover"], onPick: Props["onPick"]) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(z.id); },
    onPointerOut: () => onHover(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 6) return; // it was a drag, not a click
      onPick(z.id);
    },
  };
}

function HallBuilding({ z, hot, onHover, onPick }: { z: Zone; hot: boolean } & Pick<Props, "onHover" | "onPick">) {
  const b = zoneBox(z);
  const h = Math.max(b.h, 4.2);
  const [dx, dz] = entranceDir(z);
  const handlers = useBuildingHandlers(z, onHover, onPick);
  const facade = useMemo(() => facadeTex([Math.max(b.sx, b.sz) / 10, 1]), [b.sx, b.sz]);
  const along = b.sz > b.sx;
  return (
    <group position={[b.cx, 0, b.cz]} {...handlers}>
      <mesh position={[0, 0.3, 0]} material={plinthMat} receiveShadow castShadow>
        <boxGeometry args={[b.sx + 1.6, 0.6, b.sz + 1.6]} />
      </mesh>
      <mesh position={[0, h / 2 + 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.sx, h, b.sz]} />
        <meshStandardMaterial map={facade} color="#ffffff" roughness={0.55} emissive="#EB2127" emissiveIntensity={hot ? 0.22 : 0} />
      </mesh>
      {/* ground-floor glazing */}
      <mesh position={[0, 0.6 + Math.min(3.2, h * 0.38) / 2, 0]} material={glassMat} castShadow>
        <boxGeometry args={[b.sx + 0.12, Math.min(3.2, h * 0.38), b.sz + 0.12]} />
      </mesh>
      {/* parapet & roof */}
      <mesh position={[0, h + 0.6 + 0.4, 0]} material={parapetMat} castShadow>
        <boxGeometry args={[b.sx + 0.5, 0.8, b.sz + 0.5]} />
      </mesh>
      <mesh position={[0, h + 1.25, 0]} material={glassMat}>
        <boxGeometry args={along ? [b.sx * 0.22, 0.5, b.sz * 0.86] : [b.sx * 0.86, 0.5, b.sz * 0.22]} />
      </mesh>
      {/* rooftop AC units */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={along ? [b.sx * 0.32, h + 1.6, s * b.sz * 0.3] : [s * b.sx * 0.3, h + 1.6, b.sz * 0.32]} material={steelMat} castShadow>
          <boxGeometry args={[2.4, 1.2, 3.2]} />
        </mesh>
      ))}
      {/* red entrance canopy with columns */}
      <group position={[dx * (b.sx / 2 + 3.2), 0, dz * (b.sz / 2 + 3.2)]} rotation-y={dx !== 0 ? Math.PI / 2 : 0}>
        <mesh position={[0, 4.6, 0]} material={redMat} castShadow>
          <boxGeometry args={[Math.min(16, Math.max(b.sx, b.sz) * 0.4), 0.45, 6.4]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * Math.min(7, Math.max(b.sx, b.sz) * 0.18), 2.3, 2.6]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 4.6, 12]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function ExpoBuilding({ z, hot, onHover, onPick }: { z: Zone; hot: boolean } & Pick<Props, "onHover" | "onPick">) {
  const b = zoneBox(z);
  const wallH = 7;
  const handlers = useBuildingHandlers(z, onHover, onPick);
  return (
    <group position={[b.cx, 0, b.cz]} {...handlers}>
      <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.sx, wallH, b.sz]} />
        <meshStandardMaterial color="#f7f7f5" roughness={0.6} emissive="#EB2127" emissiveIntensity={hot ? 0.18 : 0} />
      </mesh>
      {/* vaulted fabric roof */}
      <mesh position={[0, wallH, 0]} rotation-z={Math.PI / 2} scale={[1, 1, b.sz / 2 / 9]} castShadow receiveShadow>
        <cylinderGeometry args={[9, 9, b.sx, 48, 1]} />
        <meshStandardMaterial color="#fbfaf8" roughness={0.75} emissive="#EB2127" emissiveIntensity={hot ? 0.15 : 0} />
      </mesh>
      {/* roof ribs */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-b.sx / 2 + (b.sx / 8) * i, wallH, 0]} rotation-y={Math.PI / 2} scale={[b.sz / 2 / 9, 1, 1]}>
          <torusGeometry args={[9.05, 0.18, 6, 32, Math.PI]} />
          <meshStandardMaterial color="#c9ccd1" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.4, b.sz / 2 + 0.06]} material={redMat}>
        <boxGeometry args={[b.sx, 0.5, 0.1]} />
      </mesh>
      {/* wide glass entrance */}
      <mesh position={[0, 2.2, b.sz / 2 + 0.08]} material={glassMat}>
        <boxGeometry args={[b.sx * 0.35, 3.6, 0.1]} />
      </mesh>
    </group>
  );
}

function Restaurant({ z, hot, onHover, onPick }: { z: Zone; hot: boolean } & Pick<Props, "onHover" | "onPick">) {
  const b = zoneBox(z);
  const handlers = useBuildingHandlers(z, onHover, onPick);
  return (
    <group position={[b.cx, 0, b.cz]} {...handlers}>
      <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.sx, 5.2, b.sz]} />
        <meshStandardMaterial color="#b9785c" roughness={0.85} emissive="#EB2127" emissiveIntensity={hot ? 0.2 : 0} />
      </mesh>
      <mesh position={[-b.sx / 2 - 0.05, 2.2, 0]} material={glassMat}>
        <boxGeometry args={[0.1, 3.4, b.sz * 0.8]} />
      </mesh>
      <mesh position={[0, 5.5, 0]} material={parapetMat} castShadow>
        <boxGeometry args={[b.sx + 0.6, 0.6, b.sz + 0.6]} />
      </mesh>
      {/* terrace umbrellas */}
      {[-1, 0, 1].map((i) => (
        <group key={i} position={[-b.sx / 2 - 5, 0, i * 7]}>
          <mesh position={[0, 1.3, 0]}><cylinderGeometry args={[0.05, 0.05, 2.6]} /><meshStandardMaterial color="#444" /></mesh>
          <mesh position={[0, 2.6, 0]} castShadow><coneGeometry args={[1.8, 0.7, 12]} /><meshStandardMaterial color="#f5efe4" roughness={0.9} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Gate({ z, hot, onHover, onPick }: { z: Zone; hot: boolean } & Pick<Props, "onHover" | "onPick">) {
  const [gx, gz] = toWorld(70, 79.5);
  const handlers = useBuildingHandlers(z, onHover, onPick);
  const sign = useMemo(() => signTex("ICCB", "INTERNATIONAL CONVENTION CITY BASHUNDHARA"), []);
  return (
    <group position={[gx, 0, gz]} {...handlers}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 22, 4.5, 0]} castShadow>
          <boxGeometry args={[3.2, 9, 3.2]} />
          <meshStandardMaterial color="#f1eee8" roughness={0.6} emissive="#EB2127" emissiveIntensity={hot ? 0.2 : 0} />
        </mesh>
      ))}
      <mesh position={[0, 9.4, 0]} castShadow>
        <boxGeometry args={[47.5, 1.8, 2.2]} />
        <meshStandardMaterial color="#d9161c" roughness={0.45} />
      </mesh>
      <mesh position={[0, 9.4, 1.12]}>
        <planeGeometry args={[14, 1.6]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      {/* guard house + boom barrier */}
      <mesh position={[28, 1.6, 0]} castShadow>
        <boxGeometry args={[4, 3.2, 3.6]} />
        <meshStandardMaterial color="#f1eee8" roughness={0.6} />
      </mesh>
      <mesh position={[-6, 1.1, 2]} castShadow>
        <boxGeometry args={[11, 0.18, 0.18]} />
        <meshStandardMaterial color="#d9161c" />
      </mesh>
    </group>
  );
}

/* ─── label anchors (drawn as HTML by the parent, positioned every frame) ─ */
export function campusAnchors() {
  return ZONES.map((z) => {
    const b = zoneBox(z);
    const y = z.category === "parking" ? 1 : z.id === "gate" ? 9 : z.category === "expo" ? 16 : Math.max(b.h, 4.2) + 0.5;
    const [gx, gz] = toWorld(70, 79.5);
    return { id: z.id, pos: (z.id === "gate" ? [gx, y, gz] : [b.cx, y, b.cz]) as [number, number, number] };
  });
}

/* ─── scene ──────────────────────────────────────────────────────────── */
export function Campus({ hovered, onHover, onPick }: Props) {
  return (
    <>
      <color attach="background" args={["#dfe8f1"]} />
      <fog attach="fog" args={["#e3e9ef", 600, 1600]} />
      <Sky sunPosition={[220, 140, 160]} turbidity={5} rayleigh={0.9} mieCoefficient={0.004} mieDirectionalG={0.85} distance={4500} />
      <hemisphereLight args={["#eaf2ff", "#8a8f73", 0.75]} />
      <directionalLight
        position={[200, 260, 150]}
        intensity={2.6}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-280}
        shadow-camera-right={280}
        shadow-camera-top={220}
        shadow-camera-bottom={-220}
        shadow-camera-near={50}
        shadow-camera-far={800}
      />
      <Environment resolution={128} environmentIntensity={0.7}>
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, 10, -10]} scale={[30, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#cfe3ff" position={[-12, 4, 6]} scale={[20, 10, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={0.8} color="#ffe9cf" position={[12, 2, 6]} scale={[20, 6, 1]} rotation-y={-Math.PI / 2} />
      </Environment>

      <Ground />
      <Trees />
      <Lamps />
      <ParkingLots hovered={hovered} onHover={onHover} />
      
      {ZONES.map((z) => {
        const hot = hovered === z.id;
        const p = { z, hot, onHover, onPick };
        if (z.category === "hall") return <HallBuilding key={z.id} {...p} />;
        if (z.category === "expo") return <ExpoBuilding key={z.id} {...p} />;
        if (z.category === "dining") return <Restaurant key={z.id} {...p} />;
        if (z.category === "entry") return <Gate key={z.id} {...p} />;
        return null;
      })}
    </>
  );
}
