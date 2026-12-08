"use client";
// Refs (camera controls, busy flag) are only read inside click handlers and effects; the rule
// cannot see that through the navigation helpers passed to child scenes.
/* eslint-disable react-hooks/refs */
/**
 * Explore ICCB — full-screen realistic 3D.
 * Campus → click a hall → the camera flies to its door and you're inside → click Stage / Kitchen /
 * Green room / Mezzanine to fly there → Back steps out one level at a time.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl, useCursor } from "@react-three/drei";
import {
  ArrowLeft, ArrowsOutCardinal, CaretRight, House, Plus, Minus, ArrowCounterClockwise, ArrowClockwise,
  Cube, SquaresFour, CornersIn, DoorOpen,
} from "@phosphor-icons/react";
import { ZONES, zoneById, type Zone } from "@/data/explore";
import { Campus, campusAnchors } from "./Campus";
import { HallScene, hallAnchors, type Layout } from "./HallScene";
import { ExpoScene, EXPO_SPOTS, expoAnchors, expoBounds, expoEntry, expoPose } from "./ExpoScene";
import { CAMPUS_GATE, CAMPUS_OVERVIEW, CAMPUS_TOP, approachPose, focusPose, hallGeometry, hallPose, type Pose, type Spot } from "./geometry";

type View = { hall: string | null; spot: Spot; focus: string | null };

const SPOT_LABEL: Record<Spot, string> = {
  overview: "Overview", stage: "Stage", green: "Green room", mezzanine: "Mezzanine", kitchen: "Kitchen", guest: "Entrance view",
  booths: "Exhibition booths", food: "Food court",
};

/** Buildings you can walk into: the halls and Expo Village. */
const hasInside = (z?: Zone | null) => !!z && (!!z.hall || z.category === "expo");
type Box = [[number, number, number], [number, number, number]];
function inside(z: Zone) {
  if (z.hall) {
    const spec = z.hall;
    const g = hallGeometry(spec);
    return {
      pose: (s: Spot) => hallPose(spec, s),
      bounds: [[-g.W / 2 - g.annexW + 0.4, 0.5, -g.L / 2 + 0.4], [g.W / 2 + g.annexW - 0.4, g.H - 0.35, g.L / 2 - 0.4]] as Box,
      size: Math.max(g.L, g.W),
      entry: { pos: [0, 1.7, g.L / 2 - 0.6], target: [0, 1.8, -g.L / 2] } as Pose,
      spots: ["overview", "stage", ...(spec.greenRooms ? ["green"] : []), ...(spec.mezzanine ? ["mezzanine"] : []), "kitchen", "guest"] as Spot[],
      anchors: hallAnchors(z),
    };
  }
  return { pose: expoPose, bounds: expoBounds(), size: 110, entry: expoEntry(), spots: EXPO_SPOTS, anchors: expoAnchors() };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Anchor = { id: string; pos: [number, number, number] };

/**
 * Projects 3D anchor points to the screen every frame and moves their HTML labels — no re-renders.
 * With `lift`, labels float above their building on a thin stem (so the label never hides the
 * building) and are nudged further up when they would overlap another label.
 */
function Anchors({ points, els, lift }: { points: Anchor[]; els: React.RefObject<Map<string, HTMLElement>>; lift?: boolean }) {
  const v = useRef(new THREE.Vector3());
  useFrame(({ camera, size }) => {
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const items = points
      .map((p) => {
        const q = v.current.set(...p.pos).project(camera);
        return { p, x: ((q.x + 1) / 2) * size.width, y: ((1 - q.y) / 2) * size.height, vis: q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1 };
      })
      .sort((a, b) => b.y - a.y); // nearest the bottom of the screen first
    for (const { p, x, y, vis } of items) {
      const el = els.current.get(p.id);
      if (!el) continue;
      el.style.opacity = vis ? "1" : "0";
      el.style.pointerEvents = vis ? "auto" : "none";
      if (!lift) {
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        continue;
      }
      const w = el.offsetWidth, h = el.offsetHeight;
      let up = 16;
      if (vis) {
        for (let k = 0; k < 6; k++) {
          const r = { x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - up - h - 3, y1: y - up + 3 };
          if (!placed.some((o) => r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0)) break;
          up += h + 4;
        }
        placed.push({ x0: x - w / 2, x1: x + w / 2, y0: y - up - h, y1: y - up });
      }
      el.style.transform = `translate(${x - w / 2}px, ${y - up - h}px)`;
      const stem = els.current.get(`${p.id}:stem`);
      if (stem) {
        stem.style.transform = `translate(${x - 1}px, ${y - up}px)`;
        stem.style.height = `${up}px`;
        stem.style.opacity = vis ? "1" : "0";
      }
    }
  });
  return null;
}

function setNearFar(c: CameraControlsImpl, near: number, far: number) {
  const cam = c.camera as THREE.PerspectiveCamera;
  cam.near = near;
  cam.far = far;
  cam.updateProjectionMatrix();
}

function Cursor({ on }: { on: boolean }) {
  useCursor(on);
  return null;
}

export default function ExploreExperience({ initialHall }: { initialHall?: string | null }) {
  const cc = useRef<CameraControlsImpl | null>(null);
  const startHall = initialHall && hasInside(zoneById(initialHall)) ? initialHall : null;
  const [view, setView] = useState<View>({ hall: startHall, spot: "overview", focus: null });
  const [hovered, setHovered] = useState<string | null>(null);
  const [layout, setLayout] = useState<Layout>("theatre");
  const [fade, setFade] = useState(true);
  const [ready, setReady] = useState(false);
  const [viewMode, setViewMode] = useState<"3d" | "top" | "gate">("3d");
  const [zoomHint, setZoomHint] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  // Wheel: scroll the page normally; Ctrl/⌘ + wheel or a trackpad pinch zooms the map.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const c = cc.current;
        if (c) {
          if (c.distance < 0.5) c.forward(-e.deltaY * 0.03, true);
          else c.dolly(-e.deltaY * c.distance * 0.0025, true);
        }
      } else {
        setZoomHint(true);
        clearTimeout(t);
        t = setTimeout(() => setZoomHint(false), 1400);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("wheel", onWheel); clearTimeout(t); };
  }, []);
  const busy = useRef(false);
  /** where the camera should start when a scene mounts */
  const entry = useRef<{ from: Pose; to: Pose } | null>(null);

  const go = async (p: Pose, smooth = true) => {
    const c = cc.current;
    if (!c) return;
    await c.setLookAt(...p.pos, ...p.target, smooth);
  };

  /**
   * Inside a hall the camera works first-person: after every move the orbit point is pulled right in
   * front of the camera, so dragging = looking around on the spot and +/− = walking forward/back.
   * The camera can never swing outside the walls.
   */
  const firstPerson = () => {
    const c = cc.current;
    if (!c) return;
    const pos = c.getPosition(new THREE.Vector3());
    const dir = c.getTarget(new THREE.Vector3()).sub(pos).normalize();
    c.setLookAt(pos.x, pos.y, pos.z, pos.x + dir.x * 0.1, pos.y + dir.y * 0.1, pos.z + dir.z * 0.1, false);
  };
  const goHall = async (p: Pose, smooth = true) => {
    await go(p, smooth);
    firstPerson();
  };

  /** configure the controls for the current level and play the entry move */
  useEffect(() => {
    const c = cc.current;
    if (!c || !ready) return;
    if (view.hall) {
      const ins = inside(zoneById(view.hall)!);
      c.setBoundary(new THREE.Box3(new THREE.Vector3(...ins.bounds[0]), new THREE.Vector3(...ins.bounds[1])));
      c.boundaryEnclosesCamera = true;
      c.minDistance = 0.05;
      c.maxDistance = ins.size * 1.2;
      c.minPolarAngle = 0.35;
      c.maxPolarAngle = Math.PI * 0.75;
      c.azimuthRotateSpeed = -0.35; // drag = look around (like Street View)
      c.polarRotateSpeed = -0.35;
      setNearFar(c, 0.1, 400);
    } else {
      // keep the camera over the campus so nobody can get lost
      c.setBoundary(new THREE.Box3(new THREE.Vector3(-230, 0, -150), new THREE.Vector3(230, 40, 175)));
      c.boundaryEnclosesCamera = false;
      c.minDistance = 35;
      c.maxDistance = 620;
      c.minPolarAngle = 0;
      c.maxPolarAngle = Math.PI * 0.44;
      c.azimuthRotateSpeed = 1;
      c.polarRotateSpeed = 1;
      setNearFar(c, 2, 3000);
    }
    c.boundaryFriction = 0.3;
    c.dollyToCursor = false;
    // mouse wheel scrolls the page; Ctrl/⌘ + wheel (or trackpad pinch) zooms — see the wheel handler
    c.mouseButtons.wheel = CameraControlsImpl.ACTION.NONE;
    const e = entry.current;
    entry.current = null;
    (async () => {
      if (e) {
        await go(e.from, false);
        setFade(false);
        await (view.hall ? goHall(e.to, true) : go(e.to, true));
      } else {
        if (view.hall) await goHall(inside(zoneById(view.hall)!).pose("overview"), false);
        else await go(CAMPUS_OVERVIEW, false);
        setFade(false);
      }
      busy.current = false;
    })();
    // only when the level (campus ↔ a hall) changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.hall, ready]);

  /* ─── navigation ─────────────────────────────────────────────────── */
  const enterHall = async (id: string) => {
    const z = zoneById(id);
    if (!z || busy.current) return;
    busy.current = true;
    setHovered(null);
    if (!hasInside(z)) {
      // nothing to walk into: just fly over to it
      setView((v) => ({ ...v, focus: id }));
      await go(focusPose(z));
      busy.current = false;
      return;
    }
    // swoop towards the door, then fade inside (don't wait for the camera to fully settle)
    await Promise.race([go(approachPose(z)), wait(1300)]);
    setFade(true);
    await wait(380);
    const ins = inside(z);
    entry.current = { from: ins.entry, to: ins.pose("overview") };
    setView({ hall: id, spot: "overview", focus: null });
  };

  const toCampus = async () => {
    if (busy.current) return;
    const id = view.hall;
    if (!id) {
      setView((v) => ({ ...v, focus: null }));
      await go(CAMPUS_OVERVIEW);
      return;
    }
    busy.current = true;
    setFade(true);
    await wait(380);
    entry.current = { from: approachPose(zoneById(id)!), to: focusPose(zoneById(id)!) };
    setView({ hall: null, spot: "overview", focus: id });
  };

  const toSpot = async (s: Spot) => {
    if (!view.hall || fade) return;
    setView((v) => ({ ...v, spot: s }));
    await goHall(inside(zoneById(view.hall)!).pose(s));
  };

  /* ─── navigation buttons ─────────────────────────────────────────── */
  const zoom = (dir: 1 | -1) => {
    const c = cc.current;
    if (!c) return;
    if (view.hall) c.forward(dir * 4, true); // walk 4 m
    else c.dolly(dir * c.distance * 0.3, true);
  };
  // first-person (inside a hall) turns the opposite way round the orbit point
  const rotate = (deg: number) => cc.current?.rotate(THREE.MathUtils.degToRad(view.hall ? -deg : deg), 0, true);
  const isTop = viewMode === "top";
  const toggleTop = async () => {
    const c = cc.current;
    if (!c) return;
    setViewMode(isTop ? "3d" : "top");
    setView((v) => ({ ...v, focus: null }));
    await go(isTop ? CAMPUS_OVERVIEW : CAMPUS_TOP);
  };
  const resetView = async () => {
    setViewMode("3d");
    if (view.hall) {
      setView((v) => ({ ...v, spot: "overview" }));
      await goHall(inside(zoneById(view.hall)!).pose("overview"));
    } else {
      setView((v) => ({ ...v, focus: null }));
      await go(CAMPUS_OVERVIEW);
    }
  };
  const gateView = async () => {
    setViewMode("gate");
    setView((v) => ({ ...v, focus: null }));
    await go(CAMPUS_GATE);
  };

  const back = () => {
    if (view.hall && view.spot !== "overview") toSpot("overview");
    else toCampus();
  };

  // Esc = back
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      if (e.key === "Escape") back();
      else if (e.key === "+" || e.key === "=") zoom(1);
      else if (e.key === "-") zoom(-1);
      else if (e.key === "0") resetView();
      else if (e.key === "ArrowLeft" && !e.shiftKey) rotate(-20);
      else if (e.key === "ArrowRight" && !e.shiftKey) rotate(20);
      else return;
      if (e.key.startsWith("Arrow")) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const anchorEls = useRef(new Map<string, HTMLElement>());
  const setAnchor = (id: string) => (el: HTMLElement | null) => {
    if (el) anchorEls.current.set(id, el);
    else anchorEls.current.delete(id);
  };

  const zone = zoneById(view.hall ?? view.focus);
  const atCampusTop = !view.hall && !view.focus;
  const hall = view.hall ? zoneById(view.hall)! : null;
  const ins = hall ? inside(hall) : null;
  const anchors: Anchor[] = ins ? ins.anchors : campusAnchors();
  const spots: Spot[] = ins ? ins.spots : [];

  return (
    <div ref={wrap} className="relative h-full w-full overflow-hidden bg-[#dfe8f1]">
      <Canvas
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ fov: 42, near: 0.1, far: 5000, position: CAMPUS_OVERVIEW.pos }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          setReady(true);
        }}
        onPointerMissed={() => setHovered(null)}
      >
        <Cursor on={!!hovered} />
        {hall ? (
          hall.hall ? <HallScene zone={hall} layout={layout} /> : <ExpoScene />
        ) : (
          <Campus hovered={hovered} onHover={setHovered} onPick={enterHall} />
        )}
        <Anchors points={anchors} els={anchorEls} lift={!hall} />
        <CameraControls
          ref={cc}
          makeDefault
          smoothTime={0.55}
          draggingSmoothTime={0.12}
          dollySpeed={0.6}
        />
      </Canvas>

      {/* labels / hotspot pins, positioned by <Anchors> */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {hall
          ? (anchors as (Anchor & { label: string })[]).map((p) => {
              const active = view.spot === p.id;
              return (
                <button
                  key={p.id}
                  ref={setAnchor(p.id)}
                  type="button"
                  onClick={() => toSpot(active ? "overview" : (p.id as Spot))}
                  style={{ opacity: 0 }}
                  className={`absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap rounded-full border py-1 pe-3 ps-1 text-[12px] font-semibold shadow-[0_8px_22px_-8px_rgba(0,0,0,.5)] backdrop-blur transition-[opacity,background-color] ${active ? "border-[#EB2127] bg-[#EB2127] text-white" : "border-white/60 bg-white/90 text-[#15171C] hover:bg-white"}`}
                >
                  <span className="relative grid h-5 w-5 place-items-center">
                    {!active && <span className="absolute inset-0 animate-ping rounded-full bg-[#EB2127]/40" />}
                    <span className={`relative h-2.5 w-2.5 rounded-full ${active ? "bg-white" : "bg-[#EB2127]"}`} />
                  </span>
                  {p.label}
                </button>
              );
            })
          : ZONES.flatMap((z) => {
              const hot = hovered === z.id;
              const isHall = z.category === "hall";
              const parking = z.category === "parking";
              return [
                <span
                  key={`${z.id}:stem`}
                  ref={setAnchor(`${z.id}:stem`)}
                  style={{ opacity: 0 }}
                  className="absolute left-0 top-0 w-0.5 rounded-full bg-white/90 shadow-[0_0_3px_rgba(0,0,0,.35)] after:absolute after:-bottom-1 after:-left-[3px] after:h-2 after:w-2 after:rounded-full after:bg-white after:shadow"
                />,
                <button
                  key={z.id}
                  ref={setAnchor(z.id)}
                  type="button"
                  onMouseEnter={() => setHovered(z.id)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => enterHall(z.id)}
                  style={{ opacity: 0 }}
                  className={`absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap rounded-full border py-1 ps-1 text-[12px] font-semibold shadow-[0_6px_18px_-6px_rgba(0,0,0,.35)] backdrop-blur transition-[opacity,background-color] ${parking && !hot ? "pe-1" : "pe-3"} ${hot ? "border-[#EB2127] bg-[#EB2127] text-white" : "border-white/70 bg-white/90 text-[#15171C]"}`}
                >
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[10.5px] font-bold ${hot ? "bg-white text-[#EB2127]" : isHall ? "bg-[#EB2127] text-white" : "bg-[#15171C] text-white"}`}>
                    {z.badge}
                  </span>
                  {(!parking || hot) && <span>{z.name}</span>}
                </button>,
              ];
            })}
      </div>

      {/* map controls — always there, so nobody gets lost */}
      <div className="absolute end-3 top-[116px] z-30 flex flex-col sm:top-[84px] items-center gap-1 rounded-2xl border border-white/50 bg-white/90 p-1.5 shadow-[0_12px_30px_-12px_rgba(0,0,0,.35)] backdrop-blur sm:end-5">
        <MapBtn label={view.hall ? "Walk forward (+)" : "Zoom in (+)"} onClick={() => zoom(1)}><Plus size={18} weight="bold" /></MapBtn>
        <MapBtn label={view.hall ? "Step back (−)" : "Zoom out (−)"} onClick={() => zoom(-1)}><Minus size={18} weight="bold" /></MapBtn>
        <span className="my-0.5 h-px w-6 bg-black/10" />
        <MapBtn label="Turn left (←)" onClick={() => rotate(-45)}><ArrowCounterClockwise size={18} weight="bold" /></MapBtn>
        <MapBtn label="Turn right (→)" onClick={() => rotate(45)}><ArrowClockwise size={18} weight="bold" /></MapBtn>
        <span className="my-0.5 h-px w-6 bg-black/10" />
        {!view.hall && (
          <MapBtn label={isTop ? "3D view" : "Top view"} onClick={toggleTop} active={isTop}>
            {isTop ? <Cube size={18} weight="bold" /> : <SquaresFour size={18} weight="bold" />}
          </MapBtn>
        )}
        {!view.hall && <MapBtn label="View from the main gate" onClick={gateView}><DoorOpen size={18} weight="bold" /></MapBtn>}
        <span className="my-0.5 h-px w-6 bg-black/10" />
        <MapBtn label={view.hall ? "Reset view (0)" : "Show whole campus (0)"} onClick={resetView} accent><CornersIn size={18} weight="bold" /></MapBtn>
      </div>

      {/* shown when someone scrolls over the map */}
      <div className={`pointer-events-none absolute inset-x-0 top-1/2 z-30 flex justify-center transition-opacity duration-300 ${zoomHint ? "opacity-100" : "opacity-0"}`}>
        <p className="rounded-full bg-black/70 px-4 py-2 text-[13px] font-medium text-white backdrop-blur">
          Use the <b>+ / −</b> buttons, or hold <b>Ctrl</b> (⌘) and scroll to zoom
        </p>
      </div>

      {/* fade between campus and hall */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 bg-[#0e0f11] transition-opacity duration-[380ms] ${fade ? "opacity-100" : "opacity-0"}`}
        aria-hidden
      >
        {!ready && (
          <div className="grid h-full place-items-center">
            <div className="flex flex-col items-center gap-3 text-white/80">
              <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-[#EB2127]" />
              <span className="text-[12px] font-semibold uppercase tracking-[0.2em]">Loading 3D campus</span>
            </div>
          </div>
        )}
      </div>

      {/* top bar: back + breadcrumb */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 p-3 sm:gap-3 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          {!atCampusTop && (
            <button
              type="button"
              onClick={back}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#EB2127] pe-5 ps-4 text-[13.5px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(235,33,39,.8)] transition hover:bg-[#D11319]"
            >
              <ArrowLeft size={17} weight="bold" className="rtl:-scale-x-100" /> Back
            </button>
          )}
          <nav aria-label="Where you are" className="flex h-11 items-center gap-0.5 whitespace-nowrap rounded-full border border-white/40 bg-white/85 px-1.5 text-[13px] font-semibold text-[#15171C] shadow-sm backdrop-blur sm:gap-1 sm:px-2">
            <button type="button" onClick={toCampus} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 hover:bg-black/5">
              <House size={15} weight="fill" className="text-[#EB2127]" /> <span className={zone ? "hidden sm:inline" : ""}>ICCB Campus</span>
            </button>
            {zone && (
              <>
                <CaretRight size={12} className="text-black/40 rtl:-scale-x-100" />
                <button type="button" onClick={() => (view.hall ? toSpot("overview") : undefined)} className="rounded-full px-2.5 py-1.5 hover:bg-black/5">
                  {zone.name}
                </button>
              </>
            )}
            {view.hall && view.spot !== "overview" && (
              <>
                <CaretRight size={12} className="text-black/40 rtl:-scale-x-100" />
                <span className="rounded-full px-2.5 py-1.5 text-[#D11319]">{SPOT_LABEL[view.spot]}</span>
              </>
            )}
          </nav>
        </div>

        {!hall && (
          <div className="pointer-events-auto flex h-10 items-center gap-1 rounded-full border border-white/40 bg-white/85 p-1 shadow-sm backdrop-blur sm:h-11">
            {([
              ["3d", "3D view", async () => { setViewMode("3d"); setView((v) => ({ ...v, focus: null })); await go(CAMPUS_OVERVIEW); }],
              ["top", "Top view", async () => { setViewMode("top"); setView((v) => ({ ...v, focus: null })); await go(CAMPUS_TOP); }],
              ["gate", "Gate view", gateView],
            ] as const).map(([id, label, fn]) => (
              <button
                key={id}
                type="button"
                onClick={fn}
                className={`h-8 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold transition sm:h-9 sm:px-4 sm:text-[12.5px] ${viewMode === id && !view.focus ? "bg-[#15171C] text-white" : "text-[#15171C] hover:bg-black/5"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {hall?.hall && (
          <div className="pointer-events-auto flex h-10 items-center gap-1 rounded-full border border-white/40 bg-white/85 p-1 shadow-sm backdrop-blur sm:h-11">
            {(["theatre", "banquet"] as Layout[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLayout(l)}
                className={`h-8 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold capitalize transition sm:h-9 sm:px-4 sm:text-[12.5px] ${layout === l ? "bg-[#15171C] text-white" : "text-[#15171C] hover:bg-black/5"}`}
              >
                {l} · {(l === "theatre" ? hall.hall!.capacity.theatre : hall.hall!.capacity.banquet).toLocaleString()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* bottom: quick places + hint */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 p-3 pe-[76px] sm:p-5 md:pe-5">
        <div className="pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto rounded-full border border-white/40 bg-white/85 p-1.5 shadow-sm backdrop-blur [scrollbar-width:none]">
          {hall
            ? spots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toSpot(s)}
                  className={`h-9 shrink-0 rounded-full px-4 text-[12.5px] font-semibold transition ${view.spot === s ? "bg-[#EB2127] text-white" : "text-[#15171C] hover:bg-black/5"}`}
                >
                  {s === "kitchen" && !hall.hall?.kitchen ? "Catering kitchen" : SPOT_LABEL[s]}
                </button>
              ))
            : ZONES.filter(hasInside).map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => enterHall(z.id)}
                  onMouseEnter={() => setHovered(z.id)}
                  onMouseLeave={() => setHovered(null)}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full pe-3.5 ps-1.5 text-[12.5px] font-semibold text-[#15171C] transition hover:bg-black/5"
                >
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ${z.hall ? "bg-[#EB2127]" : "bg-[#15171C]"}`}>{z.badge}</span>
                  {z.name}
                </button>
              ))}
        </div>
        <p className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[11.5px] font-medium text-white/90 backdrop-blur">
          <ArrowsOutCardinal size={13} weight="bold" />
          {hall ? "Drag to look around · tap a red pin to go there" : "Drag to turn · click a hall or Expo Village to walk inside"}
        </p>
      </div>
    </div>
  );
}

function MapBtn({ label, onClick, children, active, accent }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; accent?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`group relative grid h-10 w-10 place-items-center rounded-xl transition ${
        active ? "bg-[#15171C] text-white" : accent ? "bg-[#EB2127] text-white hover:bg-[#D11319]" : "text-[#15171C] hover:bg-black/5"
      }`}
    >
      {children}
      <span className="pointer-events-none absolute end-full me-2 hidden whitespace-nowrap rounded-md bg-[#15171C] px-2 py-1 text-[11.5px] font-medium text-white opacity-0 transition group-hover:opacity-100 sm:block">
        {label}
      </span>
    </button>
  );
}
