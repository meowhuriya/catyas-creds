/**
 * What an avatar is made of, the choices in the maker, and which parts you unlock by studying.
 * An avatar is saved as a short JSON string (the same string other students' apps read from the
 * leaderboard), so everything here is checked against the known choices before it is drawn.
 */
import type { RenderArgs } from "./render";

export interface AvatarConfig {
  v: 1;
  skin: string; freckles: boolean; mole: boolean;
  eyes: string; lips: string; tooth: boolean; glasses: boolean; eyeStyle: string; mouth: string;
  stickers: boolean; bandaid: boolean; rosy: boolean; pencil: boolean; bag: boolean;
  style: string; bangs: string; hair: string; tucked: boolean;
  hijab: string | null; underscarf: boolean; hijabPin: string;
  hat: string;
  hairAcc: string; ears: string; choker: boolean; necklace: boolean;
  top: string; topColor: string | null;
  bg: string; bgfx: string;
}

export type Choice = { id: string; label: string };
export type Swatch = { id: string; label: string; color: string };

export const SKINS: Swatch[] = [
  { id: "porcelain", label: "Porcelain", color: "#FFE2D4" }, { id: "peach", label: "Peach", color: "#FAD3BD" },
  { id: "honey", label: "Honey", color: "#EDBE98" }, { id: "tan", label: "Tan", color: "#DDA67F" },
  { id: "brown", label: "Brown", color: "#B47C58" }, { id: "deep", label: "Deep", color: "#8F5A3E" },
];
export const EYE_COLOURS: Swatch[] = [
  { id: "brown", label: "Brown", color: "#6E4430" }, { id: "grey", label: "Grey", color: "#4F4164" }, { id: "hazel", label: "Hazel", color: "#7D7438" },
  { id: "green", label: "Green", color: "#557D47" }, { id: "blue", label: "Blue", color: "#48649A" },
];
export const LIP_COLOURS: Swatch[] = [
  { id: "pink", label: "Pink", color: "#E7A4A0" }, { id: "rose", label: "Rose", color: "#D98C8F" },
  { id: "berry", label: "Berry", color: "#B86B74" }, { id: "nude", label: "Nude", color: "#D49C8A" },
];
export const HAIR_STYLES: Choice[] = [
  { id: "long", label: "Long" }, { id: "wavy", label: "Wavy" }, { id: "bun", label: "Bun" }, { id: "pigtails", label: "Pigtails" }, { id: "short", label: "Bob" },
  { id: "ponytail", label: "Ponytail" }, { id: "braids", label: "Two braids" }, { id: "curly", label: "Curly" }, { id: "afropuffs", label: "Afro puffs" },
  { id: "spacebuns", label: "Space buns" }, { id: "halfup", label: "Half-up" },
];
export const EYE_STYLES: Choice[] = [{ id: "round", label: "Round" }, { id: "sleepy", label: "Sleepy" }, { id: "sparkle", label: "Sparkly" }, { id: "wink", label: "Wink" }];
export const MOUTHS: Choice[] = [{ id: "pout", label: "Pout" }, { id: "smile", label: "Smile" }, { id: "laugh", label: "Laugh" }];
export const FRINGES: Choice[] = [
  { id: "curtain", label: "Curtain" }, { id: "side", label: "Side-swept" }, { id: "blunt", label: "Blunt" }, { id: "wispy", label: "Wispy" }, { id: "none", label: "No fringe" },
];
export const HAIR_COLOURS: Swatch[] = [
  { id: "#231A1B", label: "Black", color: "#231A1B" }, { id: "#4B3530", label: "Dark brown", color: "#4B3530" },
  { id: "#6B3F33", label: "Chestnut", color: "#6B3F33" }, { id: "#A3714F", label: "Light brown", color: "#A3714F" },
  { id: "#EBD59A", label: "Blonde", color: "#EBD59A" }, { id: "#B4533E", label: "Auburn", color: "#B4533E" },
  { id: "#2E3444", label: "Blue black", color: "#2E3444" }, { id: "#E8A9C0", label: "Pastel pink", color: "#E8A9C0" },
  { id: "#B9A6E3", label: "Lilac", color: "#B9A6E3" }, { id: "#D9D4CE", label: "Silver", color: "#D9D4CE" },
];
export const HIJAB_COLOURS: Swatch[] = [
  { id: "#C8B6E8", label: "Lavender", color: "#C8B6E8" }, { id: "#F2B8C6", label: "Blush", color: "#F2B8C6" },
  { id: "#2E3447", label: "Navy", color: "#2E3447" }, { id: "#1F1B1E", label: "Black", color: "#1F1B1E" },
  { id: "#E9DCC8", label: "Beige", color: "#E9DCC8" }, { id: "#A9D6C8", label: "Mint", color: "#A9D6C8" },
  { id: "#9C6B5A", label: "Mocha", color: "#9C6B5A" }, { id: "#F5F3EE", label: "White", color: "#F5F3EE" },
];
export const HIJAB_PINS: Choice[] = [{ id: "none", label: "No pin" }, { id: "pin", label: "Gold pin" }, { id: "flower", label: "Flower" }, { id: "ladybug", label: "Ladybug pin" }];
export const HATS: Choice[] = [
  { id: "none", label: "No hat" }, { id: "beanie", label: "Green beanie" }, { id: "beanie-pink", label: "Pink beanie" }, { id: "beanie-brown", label: "Brown beanie" },
  { id: "headband", label: "Headband" }, { id: "bear", label: "Bear beanie" }, { id: "beret", label: "Beret" }, { id: "headphones", label: "Headphones" },
  { id: "catears", label: "Cat ears" }, { id: "bucket", label: "Bucket hat" }, { id: "pompom", label: "Pom-pom beanie" }, { id: "flowercrown", label: "Flower crown" },
  { id: "tiara", label: "Tiara" }, { id: "earmuffs", label: "Earmuffs" }, { id: "grad", label: "Graduation cap" },
];
export const HAIR_ACCS: Choice[] = [
  { id: "none", label: "Nothing" }, { id: "bow", label: "Bow" }, { id: "clip", label: "Clip" }, { id: "scrunchie", label: "Scrunchie" }, { id: "butterflies", label: "Butterfly clips" },
  { id: "starclip", label: "Gold stars" }, { id: "ladybug", label: "Ladybug clip" },
];
export const EARRINGS: Choice[] = [
  { id: "none", label: "None" }, { id: "pearls", label: "Pearls" }, { id: "hoops", label: "Hoops" }, { id: "drops", label: "Drops" }, { id: "berries", label: "Strawberries" }, { id: "stars", label: "Stars" },
];
export const TOPS: Choice[] = [
  { id: "denim", label: "Denim jacket" }, { id: "overall", label: "Overalls" }, { id: "collar", label: "Lace collar" }, { id: "cardigan", label: "Cardigan" },
  { id: "tube", label: "Tube top" }, { id: "hoodie", label: "Hoodie" }, { id: "sweater", label: "Sweater" }, { id: "kurta", label: "Kurta" },
  { id: "blazer", label: "Blazer and tie" }, { id: "abaya", label: "Abaya" }, { id: "tee", label: "Cherry tee" }, { id: "puffer", label: "Puffer jacket" },
  { id: "turtleneck", label: "Turtleneck" }, { id: "shirt", label: "Button-up shirt" }, { id: "pinafore", label: "Pinafore dress" }, { id: "varsity", label: "Varsity jacket" },
  { id: "floral", label: "Floral dress" }, { id: "kimono", label: "Kimono cardigan" }, { id: "sailor", label: "Sailor collar" }, { id: "jersey", label: "Jersey" },
];
/** Colours offered for each top; the first is its own colour. */
export const TOP_COLOURS: Record<string, string[]> = {
  denim: ["#DCE6F4", "#9EC3E6", "#F3D9E4", "#E3E8D2"],
  overall: ["#9EC3E6", "#6F8FC2", "#F2B8C6", "#CFE3A6"],
  collar: ["#2E3447", "#6B3F4F", "#3F5A4A", "#8C7A6B"],
  cardigan: ["#7C503A", "#E8C3D3", "#A9C7E8", "#DCE6B8"],
  tube: ["#F9D2DE", "#FFFFFF", "#D3E7FB", "#FFE9A8"],
  hoodie: ["#C7B8E8", "#A9D6C8", "#F7C8D6", "#D9D4CE"],
  sweater: ["#F7D6E2", "#DCEBB0", "#D3E7FB", "#FFE2B8"],
  kurta: ["#A9D6C8", "#F2B8C6", "#C8B6E8", "#F4E3B5"],
  blazer: ["#2E3F5C", "#3F5A4A", "#6B3F4F", "#8C7A6B"],
  abaya: ["#2B2630", "#2E3447", "#6B5A52", "#5A4A6B"],
  tee: ["#FFFFFF", "#FFD3E0", "#D3E7FB", "#DCEBB0"],
  puffer: ["#F2B8C6", "#F4F1EC", "#2B2630", "#A9C7E8"],
  turtleneck: ["#F4E3D2", "#2B2630", "#C8B6E8", "#A9D6C8"],
  shirt: ["#D3E7FB", "#FFFFFF", "#FFE9A8", "#F7D6E2"],
  pinafore: ["#F2B8C6", "#9EC3E6", "#C8B6E8", "#DCEBB0"],
  varsity: ["#2E3F7F", "#6B2737", "#2F5A3C", "#2B2630"],
  floral: ["#FFD3E0", "#D3E7FB", "#FFE9A8", "#E3D9F6"],
  kimono: ["#C8B6E8", "#F2B8C6", "#A9D6C8", "#2E3447"],
  sailor: ["#2E3F7F", "#D9463E", "#F0709E", "#3E7C4F"],
  jersey: ["#D9463E", "#2E3F7F", "#3E7C4F", "#F2C94C"],
};
export const BG_COLOURS: Swatch[] = [
  { id: "#F6C9D4", label: "Pink", color: "#F6C9D4" }, { id: "#DDEBB4", label: "Matcha", color: "#DDEBB4" }, { id: "#D3E7FB", label: "Baby blue", color: "#D3E7FB" },
  { id: "#FFE9A8", label: "Butter", color: "#FFE9A8" }, { id: "#E3D9F6", label: "Lilac", color: "#E3D9F6" }, { id: "#FFF1D8", label: "Cream", color: "#FFF1D8" },
  { id: "#D59AA8", label: "Rose", color: "#D59AA8" }, { id: "#FFFFFF", label: "White", color: "#FFFFFF" },
];
export const BG_PATTERNS: Choice[] = [
  { id: "none", label: "Plain" }, { id: "hearts", label: "Hearts" }, { id: "heartburst", label: "Big heart" }, { id: "sparkle", label: "Sparkles" },
  { id: "checks", label: "Checks" }, { id: "stars", label: "Stars" }, { id: "clouds", label: "Clouds" }, { id: "dots", label: "Polka dots" },
];

export const DEFAULT_AVATAR: AvatarConfig = {
  v: 1, skin: "honey", freckles: false, mole: false, eyes: "brown", lips: "rose", tooth: false, glasses: false, eyeStyle: "round", mouth: "pout",
  stickers: false, bandaid: false, rosy: false, pencil: false, bag: false,
  style: "long", bangs: "curtain", hair: "#4B3530", tucked: false, hijab: null, underscarf: false, hijabPin: "none",
  hat: "none", hairAcc: "clip", ears: "pearls", choker: false, necklace: false, top: "denim", topColor: null, bg: "#F6C9D4", bgfx: "hearts",
};

// ---------------------------------------------------------------- unlocks
/** Parts you earn. `has` says whether the student has earned it, from the rank badges she holds. */
export type Earned = { goldDays: number; grandArchon: boolean };
export const LOCKS: Record<string, { how: string; has: (e: Earned) => boolean }> = {
  "hairAcc:starclip": { how: "Earn your first Golden Sovereign day (or better) in Focus.", has: (e) => e.goldDays >= 1 },
  "hairAcc:ladybug": { how: "Earn 5 Golden Sovereign days (or better) in Focus.", has: (e) => e.goldDays >= 5 },
  "hijabPin:ladybug": { how: "Earn 5 Golden Sovereign days (or better) in Focus.", has: (e) => e.goldDays >= 5 },
  "hat:grad": { how: "Earn a Grand Archon day in Focus: every to-do done plus your focus goal.", has: (e) => e.grandArchon },
};
export function lockOf(field: string, id: string, e: Earned): string | null {
  const l = LOCKS[`${field}:${id}`];
  return l && !l.has(e) ? l.how : null;
}

// ---------------------------------------------------------------- checking and drawing
const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = (v: unknown, list: { id: string }[], fb: string) => (typeof v === "string" && list.some((c) => c.id === v) ? v : fb);
const hex = (v: unknown, fb: string) => (typeof v === "string" && HEX.test(v) ? v : fb);
const bool = (v: unknown) => v === true;

/** Reads an avatar from anywhere (saved data, another student's profile) and keeps only valid choices. */
export function cleanAvatar(raw: unknown): AvatarConfig | null {
  let o: Record<string, unknown>;
  try {
    o = (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!o || typeof o !== "object") return null;
  const d = DEFAULT_AVATAR;
  const top = pick(o.top, TOPS, d.top);
  return {
    v: 1,
    skin: pick(o.skin, SKINS, d.skin), freckles: bool(o.freckles), mole: bool(o.mole),
    eyes: pick(o.eyes, EYE_COLOURS, d.eyes), lips: pick(o.lips, LIP_COLOURS, d.lips), tooth: bool(o.tooth), glasses: bool(o.glasses),
    eyeStyle: pick(o.eyeStyle, EYE_STYLES, "round"), mouth: pick(o.mouth, MOUTHS, "pout"),
    stickers: bool(o.stickers), bandaid: bool(o.bandaid), rosy: bool(o.rosy), pencil: bool(o.pencil), bag: bool(o.bag),
    style: pick(o.style, HAIR_STYLES, d.style), bangs: pick(o.bangs, FRINGES, d.bangs), hair: hex(o.hair, d.hair), tucked: bool(o.tucked),
    hijab: o.hijab == null ? null : hex(o.hijab, HIJAB_COLOURS[0].color), underscarf: bool(o.underscarf), hijabPin: pick(o.hijabPin, HIJAB_PINS, "none"),
    hat: pick(o.hat, HATS, "none"),
    hairAcc: pick(o.hairAcc, HAIR_ACCS, "none"), ears: pick(o.ears, EARRINGS, "none"), choker: bool(o.choker), necklace: bool(o.necklace),
    top, topColor: o.topColor == null ? null : hex(o.topColor, TOP_COLOURS[top][0]),
    bg: hex(o.bg, d.bg), bgfx: pick(o.bgfx, BG_PATTERNS, d.bgfx),
  };
}
export const encodeAvatar = (a: AvatarConfig) => JSON.stringify(a);

export function toRenderArgs(a: AvatarConfig): RenderArgs {
  const acc: string[] = [];
  if (a.tooth) acc.push("tooth");
  if (a.glasses) acc.push("glasses");
  if (a.ears !== "none") acc.push(a.ears);
  if (a.choker) acc.push("choker");
  if (a.necklace) acc.push("necklace");
  if (a.hat === "headphones") acc.push("headphones");
  for (const k of ["stickers", "bandaid", "rosy", "pencil", "bag"] as const) if (a[k]) acc.push(k);
  if (a.hijab) {
    if (a.underscarf) acc.push("underscarf");
    if (a.hijabPin !== "none") acc.push(a.hijabPin);
  } else if (a.hairAcc !== "none") acc.push(a.hairAcc);
  return {
    skin: a.skin, hair: a.hair, style: a.style, bangs: a.bangs, eyes: a.eyes, lips: a.lips,
    top: a.top, topColor: a.topColor ?? undefined, hat: a.hat === "none" || a.hat === "headphones" ? null : a.hat,
    acc, bg: a.bg, bgfx: a.bgfx === "none" ? null : a.bgfx, freckles: a.freckles, mole: a.mole,
    hijab: a.hijab, tucked: a.tucked && canTuck(a.style), eyeStyle: a.eyeStyle, mouth: a.mouth,
  };
}

/** Long styles can fall in front of or behind the shoulders. */
export const canTuck = (style: string) => style === "long" || style === "wavy" || style === "halfup";

/** A random look from the unlocked parts. */
export function shuffleAvatar(e: Earned, keepHijab: boolean | null): AvatarConfig {
  const r = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
  const ok = (field: string) => (c: { id: string }) => !lockOf(field, c.id, e);
  const top = r(TOPS).id;
  const wearHijab = keepHijab ?? Math.random() < 0.25;
  return {
    v: 1, skin: r(SKINS).id, freckles: Math.random() < 0.25, mole: Math.random() < 0.15,
    eyes: r(EYE_COLOURS).id, lips: r(LIP_COLOURS).id, tooth: Math.random() < 0.2, glasses: Math.random() < 0.2,
    eyeStyle: Math.random() < 0.6 ? "round" : r(EYE_STYLES).id, mouth: r(MOUTHS).id,
    stickers: Math.random() < 0.12, bandaid: Math.random() < 0.08, rosy: Math.random() < 0.2, pencil: Math.random() < 0.1, bag: Math.random() < 0.2,
    style: r(HAIR_STYLES).id, bangs: r(FRINGES).id, hair: r(HAIR_COLOURS).color, tucked: Math.random() < 0.4,
    hijab: wearHijab ? r(HIJAB_COLOURS).color : null, underscarf: Math.random() < 0.5, hijabPin: r(HIJAB_PINS.filter(ok("hijabPin"))).id,
    hat: wearHijab ? "none" : Math.random() < 0.45 ? r(HATS.filter(ok("hat"))).id : "none",
    hairAcc: r(HAIR_ACCS.filter(ok("hairAcc"))).id, ears: r(EARRINGS).id, choker: Math.random() < 0.2, necklace: Math.random() < 0.2,
    top, topColor: r(TOP_COLOURS[top]), bg: r(BG_COLOURS).color, bgfx: r(BG_PATTERNS).id,
  };
}
