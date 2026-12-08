/**
 * Shared geometry for the 3D explorer: where things sit on the campus and inside each hall,
 * plus the camera "poses" used when flying between them. Units are metres.
 */
import type { HallSpec, Zone } from "@/data/explore";

export const FT = 0.3048;
/** plan unit (10 ft) in metres */
export const M = 3.048;
const CX = 71, CY = 45;

export const toWorld = (x: number, y: number): [number, number] => [(x - CX) * M, (y - CY) * M];

export function zoneBox(z: Zone) {
  const [x0, z0] = toWorld(z.x, z.y);
  const sx = z.w * M, sz = z.d * M;
  return { cx: x0 + sx / 2, cz: z0 + sz / 2, sx, sz, h: z.h * M };
}

/** Which side of the building faces the boulevard (its entrance). Unit vector in x/z. */
export function entranceDir(z: Zone): [number, number] {
  if (z.id === "noboratri") return [0, 1];
  if (z.category === "expo") return [0, 1];
  if (z.category === "dining") return [-1, 0];
  return z.x > 70 ? [-1, 0] : [1, 0];
}

export type Pose = { pos: [number, number, number]; target: [number, number, number] };

export const CAMPUS_OVERVIEW: Pose = { pos: [150, 190, 300], target: [0, 0, 15] };
/** straight down over the campus */
export const CAMPUS_TOP: Pose = { pos: [0, 470, 16], target: [0, 0, 15] };
/** standing just outside the main gate, looking up the boulevard */
export const CAMPUS_GATE: Pose = { pos: [-3, 26, 165], target: [-3, 4, 40] };

/** Camera pose that swoops down to a building's entrance (used before going inside). */
export function approachPose(z: Zone): Pose {
  const b = zoneBox(z);
  const [dx, dz] = entranceDir(z);
  const door: [number, number] = [b.cx + dx * (b.sx / 2), b.cz + dz * (b.sz / 2)];
  return {
    pos: [door[0] + dx * 22 + dz * 6, 9, door[1] + dz * 22 - dx * 6],
    target: [door[0], 4, door[1]],
  };
}

/** A pleasant orbit view of any building on the campus. */
export function focusPose(z: Zone): Pose {
  const b = zoneBox(z);
  const r = Math.max(b.sx, b.sz) * 1.15 + 40;
  return { pos: [b.cx + r * 0.55, r * 0.75, b.cz + r * 0.8], target: [b.cx, b.h * 0.4, b.cz] };
}

/* ─── Inside a hall ───────────────────────────────────────────────────── */

export type Spot = "overview" | "stage" | "green" | "mezzanine" | "kitchen" | "guest" | "booths" | "food";

export function hallGeometry(spec: HallSpec) {
  const W = spec.width * FT, L = spec.length * FT, H = spec.height * FT;
  const stageD = Math.min(8, Math.max(3, L * 0.13));
  const stageW = Math.max(W * 0.58, Math.min(W - 2, 5));
  const stageH = H > 6 ? 1.1 : 0.6;
  const mezzD = spec.mezzanine ? (spec.mezzanine / spec.width) * FT : 0;
  const mezzY = Math.min(H * 0.45, 5.2);
  const annexW = Math.min(7, Math.max(4.2, W * 0.28));
  // green rooms live in annexes beside the stage, the kitchen further back on the east side
  const green = Array.from({ length: spec.greenRooms }, (_, i) => {
    const side = i === 0 ? -1 : 1;
    const d = Math.min(Math.max(stageD + 1, 5), L * 0.35);
    return { side, z0: -L / 2, z1: -L / 2 + d, door: -L / 2 + d / 2 };
  });
  const kd = Math.min(Math.max(7, L * 0.22), L * 0.45);
  const kz0 = spec.greenRooms > 1 ? -L / 2 + (green[1].z1 - green[1].z0) + 1.5 : -L / 2 + L * 0.3;
  const kitchen = { side: 1, z0: Math.min(kz0, L / 2 - kd - 1), z1: Math.min(kz0, L / 2 - kd - 1) + kd };
  const roomH = Math.min(H, 3.4);
  const entranceW = Math.min(6, W * 0.32);
  return { W, L, H, stageD, stageW, stageH, mezzD, mezzY, annexW, green, kitchen, roomH, entranceW };
}

export function hallPose(spec: HallSpec, spot: Spot): Pose {
  const g = hallGeometry(spec);
  const { W, L, H } = g;
  switch (spot) {
    case "stage":
      return { pos: [W * 0.12, Math.min(2.6, H * 0.6), -L / 2 + g.stageD + Math.min(10, L * 0.25)], target: [0, g.stageH + 1.2, -L / 2 + 1] };
    case "green": {
      const r = g.green[0];
      const cx = -W / 2 - g.annexW / 2;
      return { pos: [cx + g.annexW * 0.3, 1.6, r.z1 - 0.6], target: [cx - g.annexW * 0.2, 1.3, r.z0 + 0.6] };
    }
    case "kitchen": {
      const k = g.kitchen;
      const cx = W / 2 + g.annexW / 2;
      return { pos: [cx - g.annexW * 0.3, 1.7, k.z1 - 0.6], target: [cx + g.annexW * 0.15, 1.0, k.z0 + 1] };
    }
    case "mezzanine":
      return { pos: [W * 0.22, g.mezzY + 1.7, L / 2 - 1.2], target: [0, g.mezzY * 0.4, -L / 2 + 6] };
    case "guest":
      return { pos: [0.4, 1.65, L / 2 - 1.2], target: [0, 2, -L / 2] };
    default:
      return { pos: [W / 2 - 1.2, Math.min(H * 0.82, H - 0.6), L / 2 - 1.2], target: [0, 0.8, -L * 0.12] };
  }
}
