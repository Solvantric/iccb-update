/**
 * Explore ICCB — campus map + hall interiors.
 *
 * Hall figures come from ICCB's own hall pages (iccbbg.com/hall/*, read Dec 2026) and venue listings.
 * ⚠️ The campus POSITIONS are an illustrative layout built from public descriptions
 *    ("Hall-1 is the first hall on the right after entering; Hall-2 the first on the left, closer to
 *    the Expo Zone", next to the 300 ft Purbachal Expressway). Ask ICCB management for the real site
 *    plan and move the x / y values below to match — nothing else needs to change.
 *
 * Units: 1 plan unit = 10 ft. x → east, y → south (the main road / gate side).
 */

export type ZoneCategory = "hall" | "expo" | "dining" | "parking" | "entry";

export interface HallSpec {
  /** length × width × height in feet */
  length: number;
  width: number;
  height: number;
  area: number;
  mezzanine?: number;
  capacity: { theatre: number; banquet: number; classroom?: number; ushape?: number };
  greenRooms: number;
  kitchen?: string;
  view?: string;
  /** Optional 360° / Matterport link — loaded only when a visitor asks for it. */
  tour360?: string;
}

export interface Zone {
  id: string;
  category: ZoneCategory;
  name: string;
  badge: string;
  short: string;
  description: string;
  /** footprint in plan units */
  x: number; y: number; w: number; d: number;
  /** building height in plan units (0 = flat area) */
  h: number;
  photo?: string;
  facts: { label: string; value: string }[];
  /** link to the hall page on this site */
  href?: string;
  hall?: HallSpec;
}

const ft = (n: number) => n / 10;

/* Three identical "grand halls" — 205 × 78 × 34 ft, pillar-free, 2,050 sq ft mezzanine. */
const GRAND: HallSpec = {
  length: 205, width: 78, height: 34,
  area: 205 * 78,
  mezzanine: 2050,
  capacity: { theatre: 1600, banquet: 800, classroom: 650, ushape: 300 },
  greenRooms: 2,
};

export const ZONES: Zone[] = [
  /* ─── Entry ─────────────────────────────────────────────── */
  {
    id: "gate",
    category: "entry",
    name: "Main Gate & Reception",
    badge: "G",
    short: "Your arrival point off the 300 ft Purbachal Expressway",
    description:
      "Every guest enters here. Security, reception and guest transport meet you at the gate, and the central boulevard leads straight to all the halls.",
    x: 64, y: 76, w: 12, d: 4, h: 0.9,
    facts: [
      { label: "Access", value: "Kuril Bishwa Road · 300 ft Purbachal Expressway" },
      { label: "Security", value: "Trained guards · 24h CCTV" },
      { label: "Services", value: "Guest transport · Wi-Fi" },
    ],
  },

  /* ─── Halls ─────────────────────────────────────────────── */
  {
    id: "gulnaksha",
    category: "hall",
    name: "Gulnaksha",
    badge: "1",
    short: "Hall 01 · first hall on the right",
    description:
      "The first hall on your right as you enter. Pillar-free, 34 ft ceilings, a 2,050 sq ft mezzanine and garden & roadside views.",
    x: 79, y: 50, w: ft(78), d: ft(205), h: ft(34),
    photo: "/images/iccb/halls/gulnaksha.jpg",
    href: "/venues/gulnaksha",
    facts: [
      { label: "Size", value: "205 × 78 ft · 34 ft high" },
      { label: "Theatre", value: "1,600 guests" },
      { label: "Banquet", value: "800 guests" },
    ],
    hall: { ...GRAND, view: "Garden & roadside view" },
  },
  {
    id: "pushpoguchcho",
    category: "hall",
    name: "Pushpoguchcho",
    badge: "2",
    short: "Hall 02 · first hall on the left, next to Expo",
    description:
      "The first hall on your left, closest to Expo Village. Same grand pillar-free shell as Gulnaksha — ideal when an event spills into an exhibition.",
    x: 53, y: 50, w: ft(78), d: ft(205), h: ft(34),
    photo: "/images/iccb/halls/pushpoguchcho.jpg",
    href: "/venues/pushpoguchcho",
    facts: [
      { label: "Size", value: "205 × 78 ft · 34 ft high" },
      { label: "Theatre", value: "1,600 guests" },
      { label: "Banquet", value: "800 guests" },
    ],
    hall: { ...GRAND, view: "Garden view · beside Expo Village" },
  },
  {
    id: "rajdarshan",
    category: "hall",
    name: "Rajdarshan",
    badge: "3",
    short: "Hall 03 · with front flower garden",
    description:
      "A grand pillar-free hall fronted by a flower garden — a favourite for summits, conferences and formal receptions.",
    x: 79, y: 22, w: ft(78), d: ft(205), h: ft(34),
    photo: "/images/iccb/halls/rajdarshan.jpg",
    href: "/venues/rajdarshan",
    facts: [
      { label: "Size", value: "205 × 78 ft · 34 ft high" },
      { label: "Theatre", value: "1,600 guests" },
      { label: "Banquet", value: "800 guests" },
    ],
    hall: { ...GRAND, view: "Front flower garden" },
  },
  {
    id: "noboratri",
    category: "hall",
    name: "Noboratri",
    badge: "4",
    short: "Hall 04 · the largest hall",
    description:
      "ICCB's largest hall — 231 ft long with a 38 ft ceiling and a 5,500 sq ft mezzanine. Built for national conventions, concerts and mega receptions.",
    x: 57, y: 6, w: ft(231), d: ft(98), h: ft(38),
    photo: "/images/iccb/halls/noboratri.jpg",
    href: "/venues/noboratri",
    facts: [
      { label: "Size", value: "231 × 98 ft · 38 ft high" },
      { label: "Theatre", value: "3,000+ guests" },
      { label: "Banquet", value: "1,200 guests" },
    ],
    hall: {
      length: 231, width: 98, height: 38, area: 231 * 98, mezzanine: 5500,
      capacity: { theatre: 3000, banquet: 1200 },
      greenRooms: 2,
    },
  },
  {
    id: "pushpanjali",
    category: "hall",
    name: "Pushpanjali",
    badge: "5",
    short: "Hall 05 · mid-size with its own kitchen",
    description:
      "A 15,000 sq ft mid-size hall with its own indoor and outdoor kitchen and a garden looking onto Expo Village.",
    x: 50, y: 30, w: ft(110), d: ft(80), h: 1.6,
    photo: "/images/iccb/halls/pushpanjali.jpg",
    href: "/venues/pushpanjali",
    facts: [
      { label: "Size", value: "15,000 sq ft · 110 × 80 ft" },
      { label: "Theatre", value: "600 guests" },
      { label: "Banquet", value: "350 guests" },
    ],
    hall: {
      length: 110, width: 80, height: 12, area: 15000,
      capacity: { theatre: 600, banquet: 350, classroom: 150, ushape: 100 },
      greenRooms: 1, kitchen: "Indoor & outdoor kitchen", view: "Garden with Expo view",
    },
  },
  {
    id: "seminar-hall",
    category: "hall",
    name: "Seminar Hall",
    badge: "6",
    short: "Hall 06 · for 60–120 guests",
    description:
      "The smallest, most focused room on campus — 3,300 sq ft with its own 600 sq ft kitchen/service area. Perfect for seminars, trainings and board meetings.",
    x: 50, y: 21, w: ft(79), d: ft(27), h: 1.4,
    photo: "/images/iccb/halls/seminar-hall.jpg",
    href: "/venues/seminar-hall",
    facts: [
      { label: "Size", value: "3,300 sq ft · 79 × 27 ft" },
      { label: "Theatre", value: "120 guests" },
      { label: "Banquet", value: "100 guests" },
    ],
    hall: {
      length: 79, width: 27, height: 12, area: 3300,
      capacity: { theatre: 120, banquet: 100, classroom: 70, ushape: 60 },
      greenRooms: 1, kitchen: "600 sq ft kitchen / service area", view: "Garden with Expo view",
    },
  },

  /* ─── Expo, dining, parking ─────────────────────────────── */
  {
    id: "expo-village",
    category: "expo",
    name: "Expo Village",
    badge: "E",
    short: "Bangladesh's largest single-roof exhibition space",
    description:
      "A vast single-roof exhibition hall of about 12,500 m² — over 10,000 visitors at once, modular booths, and its own parking. Home to Dhaka's biggest trade fairs.",
    x: 6, y: 36, w: 38, d: 34, h: 2.6,
    photo: "/images/iccb/halls/expo-floor.jpg",
    href: "/expo-zone",
    facts: [
      { label: "Floor", value: "≈ 12,500 m² · single roof" },
      { label: "Visitors", value: "10,000+ at once" },
      { label: "Parking", value: "1,000+ cars nearby" },
    ],
  },
  {
    id: "heritage",
    category: "dining",
    name: "ICCB Heritage Restaurant",
    badge: "R",
    short: "Fine dining on campus",
    description:
      "ICCB's own restaurant — for VIP lunches, client dinners or a calm meal between sessions. ICCB Catering serves every hall from the same kitchens.",
    x: 92, y: 40, w: 9, d: 8, h: 1.5,
    href: "/services/heritage-restaurant",
    facts: [
      { label: "Type", value: "Restaurant & catering" },
      { label: "Good for", value: "VIP dining · client meals" },
    ],
  },
  {
    id: "parking-a",
    category: "parking",
    name: "Parking A — Front",
    badge: "P",
    short: "Closest to the gate and Halls 1 & 3",
    description: "The main car park beside the gate — the quickest walk to Gulnaksha, Rajdarshan and the restaurant.",
    x: 106, y: 52, w: 30, d: 26, h: 0,
    facts: [{ label: "Best for", value: "Halls 1 · 3 · Restaurant" }],
  },
  {
    id: "parking-b",
    category: "parking",
    name: "Parking B — East",
    badge: "P",
    short: "Serves Noboratri and Rajdarshan",
    description: "A large east-side lot for the inner halls, with a direct path to Noboratri.",
    x: 106, y: 6, w: 30, d: 42, h: 0,
    facts: [{ label: "Best for", value: "Halls 3 · 4" }],
  },
  {
    id: "parking-c",
    category: "parking",
    name: "Parking C — Expo",
    badge: "P",
    short: "Exhibitor & visitor parking for Expo Village",
    description: "Dedicated parking behind Expo Village for exhibitors, trucks and fair visitors.",
    x: 6, y: 6, w: 38, d: 26, h: 0,
    facts: [{ label: "Best for", value: "Expo Village · Halls 5 · 6" }],
  },
];

export const zoneById = (id: string | null | undefined) => ZONES.find((z) => z.id === id);
