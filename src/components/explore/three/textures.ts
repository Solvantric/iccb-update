/**
 * Procedural textures drawn on a <canvas> at runtime — realistic surfaces with zero image downloads.
 * Each texture is created once and cached.
 */
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat?: [number, number], srgb = true) {
  const k = `${key}:${repeat?.join("x") ?? ""}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  cache.set(k, t);
  return t;
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function noise(g: CanvasRenderingContext2D, s: number, alpha: number, seed = 3, dot = 1) {
  const r = rng(seed);
  for (let i = 0; i < s * s * 0.06; i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(r() * s, r() * s, dot, dot);
  }
}

/** Polished cream marble tiles with soft veins and thin grout lines. */
export const marbleTex = (repeat: [number, number]) =>
  make("marble", 1024, (g, s) => {
    g.fillStyle = "#efe7dc";
    g.fillRect(0, 0, s, s);
    const r = rng(11);
    const tiles = 2;
    const t = s / tiles;
    for (let i = 0; i < tiles; i++)
      for (let j = 0; j < tiles; j++) {
        const tone = 228 + Math.floor(r() * 14);
        g.fillStyle = `rgb(${tone + 8},${tone + 2},${tone - 8})`;
        g.fillRect(i * t, j * t, t, t);
        // veins
        for (let v = 0; v < 5; v++) {
          g.strokeStyle = `rgba(150,130,110,${0.06 + r() * 0.1})`;
          g.lineWidth = 0.6 + r() * 1.8;
          g.beginPath();
          let x = i * t + r() * t, y = j * t;
          g.moveTo(x, y);
          for (let k = 0; k < 8; k++) {
            x += (r() - 0.5) * t * 0.35;
            y += t / 8;
            g.lineTo(x, y);
          }
          g.stroke();
        }
      }
    noise(g, s, 0.05, 5);
    g.strokeStyle = "rgba(120,105,90,.35)";
    g.lineWidth = 2;
    for (let i = 0; i <= tiles; i++) {
      g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, s); g.stroke();
      g.beginPath(); g.moveTo(0, i * t); g.lineTo(s, i * t); g.stroke();
    }
  }, repeat);

/** Deep maroon banquet carpet with a gold medallion pattern. */
export const carpetTex = (repeat: [number, number]) =>
  make("carpet", 512, (g, s) => {
    g.fillStyle = "#5c1318";
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.12, 9, 2);
    g.strokeStyle = "rgba(201,162,90,.55)";
    g.lineWidth = 3;
    const c = s / 2;
    for (const [cx, cy] of [[c, c], [0, 0], [s, 0], [0, s], [s, s]]) {
      g.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 4) {
        const rr = a % (Math.PI / 2) === 0 ? 90 : 55;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.stroke();
    }
    g.strokeStyle = "rgba(201,162,90,.25)";
    g.lineWidth = 1.5;
    g.strokeRect(6, 6, s - 12, s - 12);
  }, repeat);

/** Cream wall with tall raised panels and a thin gold trim. */
export const panelTex = (repeat: [number, number]) =>
  make("panel", 512, (g, s) => {
    const grd = g.createLinearGradient(0, 0, 0, s);
    grd.addColorStop(0, "#f6f1e8");
    grd.addColorStop(1, "#e9e0d2");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.03, 4);
    const m = 40;
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fillRect(m, m, s - 2 * m, s - 2 * m);
    g.strokeStyle = "rgba(170,140,90,.55)";
    g.lineWidth = 3;
    g.strokeRect(m, m, s - 2 * m, s - 2 * m);
    g.strokeStyle = "rgba(0,0,0,.08)";
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, s); g.stroke();
  }, repeat);

/** Brushed stainless steel for the kitchen. */
export const steelTex = () =>
  make("steel", 256, (g, s) => {
    g.fillStyle = "#b9bcc0";
    g.fillRect(0, 0, s, s);
    const r = rng(21);
    for (let y = 0; y < s; y++) {
      const v = 170 + Math.floor(r() * 50);
      g.fillStyle = `rgba(${v},${v},${v + 4},.5)`;
      g.fillRect(0, y, s, 1);
    }
  }, [2, 2]);

/** Kitchen floor: anti-slip grey tiles. */
export const kitchenFloorTex = (repeat: [number, number]) =>
  make("kfloor", 256, (g, s) => {
    g.fillStyle = "#9a9d9f";
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.25, 8, 2);
    g.strokeStyle = "rgba(60,60,60,.6)";
    g.lineWidth = 3;
    g.strokeRect(0, 0, s, s);
  }, repeat);

/** White glossy kitchen wall tiles. */
export const tileTex = (repeat: [number, number]) =>
  make("tile", 256, (g, s) => {
    g.fillStyle = "#f4f5f6";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(150,155,160,.6)";
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, (i * s) / 4); g.lineTo(s, (i * s) / 4); g.stroke();
      g.beginPath(); g.moveTo((i * s) / 2, 0); g.lineTo((i * s) / 2, s); g.stroke();
    }
  }, repeat);

/** LED wall content — branded welcome slide. */
export const ledTex = (title: string) =>
  make(`led-${title}`, 1024, (g, s) => {
    const h = s / 2;
    g.canvas.height = h;
    const grd = g.createLinearGradient(0, 0, s, h);
    grd.addColorStop(0, "#3d0507");
    grd.addColorStop(0.55, "#b0141a");
    grd.addColorStop(1, "#1a0203");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, h);
    g.globalAlpha = 0.18;
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = "#ffffff";
      g.lineWidth = 1;
      g.beginPath();
      g.arc(s * 0.82, h * 0.2, 60 + i * 38, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#ffffff";
    g.textAlign = "center";
    g.font = "600 30px Inter, Arial, sans-serif";
    g.fillText("WELCOME TO", s / 2, h * 0.34);
    g.font = "700 92px Oswald, Impact, Arial Narrow, sans-serif";
    g.fillText(title.toUpperCase(), s / 2, h * 0.56);
    g.font = "500 24px Inter, Arial, sans-serif";
    g.fillStyle = "rgba(255,255,255,.8)";
    g.fillText("INTERNATIONAL CONVENTION CITY BASHUNDHARA", s / 2, h * 0.72);
    // LED pixel grid
    g.fillStyle = "rgba(0,0,0,.18)";
    for (let x = 0; x < s; x += 4) g.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, s, 1);
  });

/** Facade of the big halls: white panels with vertical fins. */
export const facadeTex = (repeat: [number, number]) =>
  make("facade", 512, (g, s) => {
    g.fillStyle = "#f3f1ec";
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.04, 2);
    for (let x = 0; x < s; x += s / 8) {
      g.fillStyle = "rgba(0,0,0,.07)";
      g.fillRect(x, 0, 6, s);
      g.fillStyle = "rgba(255,255,255,.7)";
      g.fillRect(x + 6, 0, 3, s);
    }
    g.fillStyle = "rgba(0,0,0,.06)";
    g.fillRect(0, s - 10, s, 10);
  }, repeat);

/** Asphalt. */
export const asphaltTex = (repeat: [number, number]) =>
  make("asphalt", 256, (g, s) => {
    g.fillStyle = "#55595f";
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.35, 12, 1.5);
  }, repeat);

/** Lawn. */
export const grassTex = (repeat: [number, number]) =>
  make("grass", 256, (g, s) => {
    g.fillStyle = "#86ad62";
    g.fillRect(0, 0, s, s);
    const r = rng(17);
    for (let i = 0; i < 2600; i++) {
      const v = r();
      g.fillStyle = v > 0.5 ? "rgba(70,110,45,.35)" : "rgba(170,200,120,.3)";
      g.fillRect(r() * s, r() * s, 2, 3);
    }
  }, repeat);

/** Paving for plazas and walkways. */
export const pavingTex = (repeat: [number, number]) =>
  make("paving", 256, (g, s) => {
    g.fillStyle = "#d9d4ca";
    g.fillRect(0, 0, s, s);
    noise(g, s, 0.08, 6);
    g.strokeStyle = "rgba(120,110,95,.35)";
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, (i * s) / 4); g.lineTo(s, (i * s) / 4); g.stroke();
      const off = i % 2 ? s / 4 : 0;
      for (let j = 0; j <= 2; j++) {
        g.beginPath(); g.moveTo(off + (j * s) / 2, (i * s) / 4); g.lineTo(off + (j * s) / 2, ((i + 1) * s) / 4); g.stroke();
      }
    }
  }, repeat);

/** Sign board text, e.g. the gate "ICCB" sign. */
export const signTex = (text: string, sub?: string) =>
  make(`sign-${text}-${sub}`, 512, (g, s) => {
    const h = s / 4;
    g.canvas.height = h;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, s, h);
    g.fillStyle = "#EB2127";
    g.textAlign = "center";
    g.font = "800 72px Oswald, Impact, Arial Narrow, sans-serif";
    g.fillText(text, s / 2, sub ? h * 0.62 : h * 0.72);
    if (sub) {
      g.fillStyle = "#30333F";
      g.font = "600 18px Inter, Arial, sans-serif";
      g.fillText(sub, s / 2, h * 0.9);
    }
  });
